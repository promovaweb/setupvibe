// Gera a spec 0094 do SetupVibe (Proxmox: criar e configurar VM e contêiner) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  create: "shared/tests/proxmox-guest-create.test.ts",
  cfg: "shared/tests/proxmox-guest-config.test.ts",
  api: "shared/tests/proxmox-create-api.test.ts",
  mcp: "shared/tests/proxmox-create-mcp.test.ts",
  web: "web/tests/modules/proxmox-create.test.tsx",
  tui: "shared/tests/tui-proxmox-create.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Lista de ISOs e de templates de contêiner", "US-001, FR-001", "create", `Feature: Imagens disponíveis para instalar

  Scenario: ISOs e templates dos armazenamentos
    Given o armazenamento "local" do nó "pve1" com a ISO "local:iso/debian-13.iso" e o template "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst"
    When o operador roda "proxmox image list --json"
    Then a saída traz, por imagem, volume, nome do arquivo, tipo ("iso" ou "template"), armazenamento, nó e tamanho
    And as leituras de conteúdo foram GET /nodes/pve1/storage/local/content com content igual a "iso" e a "vztmpl"

  Scenario: só os armazenamentos que guardam imagens são lidos
    Given o armazenamento "ssd" sem "iso" nem "vztmpl" no conteúdo
    When o operador roda "proxmox image list"
    Then nenhuma leitura de conteúdo é feita em "ssd"`],
  ["Filtros e lista vazia de imagens", "US-001, FR-001, NFR-001", "create", `Feature: Filtrar imagens

  Scenario Outline: filtros
    When o operador roda "proxmox image list <filtro> --json"
    Then a saída traz só <resultado>

    Examples:
      | filtro            | resultado                         |
      | --kind iso        | as ISOs                           |
      | --kind template   | os templates de contêiner         |
      | --storage local   | as imagens do armazenamento local |
      | --node pve2       | as imagens visíveis no nó pve2    |

  Scenario: nenhuma imagem
    Given nenhum armazenamento com ISO ou template
    When o operador roda "proxmox image list"
    Then a saída diz que não há imagem e como enviar uma, e o command termina com 0

  Scenario: tipo inválido
    When o operador roda "proxmox image list --kind disco"
    Then o command falha dizendo que --kind aceita iso ou template`],
  ["Bridges de um nó", "US-001, FR-002", "create", `Feature: Bridges de rede do nó

  Scenario: lista
    Given o nó "pve1" com as bridges "vmbr0" (ativa, 192.168.1.10/24) e "vmbr1" (inativa)
    When o operador roda "proxmox bridges --node pve1 --json"
    Then a saída traz, por bridge, nome, nó, se está ativa, endereço e comentário
    And a única requisição foi GET /nodes/pve1/network com type igual a "any_bridge"

  Scenario: todos os nós
    When o operador roda "proxmox bridges --json" num cluster de dois nós
    Then a saída traz as bridges dos dois nós`],
  ["Bridges: nó que não existe e nó sem bridge", "US-001, FR-002, NFR-001", "create", `Feature: Estados da lista de bridges

  Scenario: nó que não existe
    When o operador roda "proxmox bridges --node pve9"
    Then o command falha dizendo que o nó "pve9" não existe e quais existem

  Scenario: nó sem bridge
    Given um nó sem bridge
    When o operador roda "proxmox bridges --node pve1"
    Then a saída diz que o nó não tem bridge e o command termina com 0

  Scenario: nó fora do ar no cluster
    Given o nó "pve2" offline
    When o operador roda "proxmox bridges"
    Then as bridges de "pve1" aparecem e "pve2" é citado como fora do ar`],
  ["Plano da criação de VM", "US-002, FR-003", "create", `Feature: Plano de uma VM nova

  Scenario: plano com os padrões
    When o operador roda "proxmox vm create --node pve1 --name web01 --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --dry-run"
    Then o plano mostra o ID livre lido de /cluster/nextid, o nó, o nome, 2 núcleos, 2048 MiB, o disco de 32 GiB em "local-lvm", a ISO, a bridge "vmbr0" e o firmware "seabios"
    And nenhuma requisição de escrita é feita

  Scenario: ID escolhido
    When o operador acrescenta "--vmid 150"
    Then o plano mostra o ID 150 e /cluster/nextid não é lido`],
  ["Execução da criação de VM", "US-002, FR-003, NFR-002", "create", `Feature: Criar a VM

  Scenario: execução
    When o operador roda "proxmox vm create --node pve1 --name web01 --vmid 150 --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --yes"
    Then o command envia POST /nodes/pve1/qemu com vmid 150, name "web01", cores 2, memory 2048, ostype "l26", scsihw "virtio-scsi-single", scsi0 "local-lvm:32", ide2 "local:iso/debian-13.iso,media=cdrom", net0 "virtio,bridge=vmbr0" e boot "order=scsi0;ide2;net0"
    And espera a tarefa devolvida pelo Proxmox terminar com "OK"
    And o resultado devolve o guest 150 com nome, tipo, nó e estado

  Scenario: progresso
    When a tarefa ainda está rodando
    Then o command informa que está esperando a tarefa, com o UPID`],
  ["Opções da VM", "US-002, FR-003", "create", `Feature: Opções de uma VM nova

  Scenario Outline: opção e campo enviado
    When o operador acrescenta <opção> à criação
    Then o corpo da requisição traz <enviado>

    Examples:
      | opção                     | enviado                                                                              |
      | --cores 4 --memory 8192   | cores 4 e memory 8192                                                                |
      | --bios ovmf               | bios "ovmf", machine "q35" e efidisk0 "local-lvm:1,efitype=4m,pre-enrolled-keys=1"   |
      | --bridge vmbr1            | net0 "virtio,bridge=vmbr1"                                                           |
      | --ostype win11            | ostype "win11"                                                                       |
      | --agent                   | agent 1                                                                              |
      | --onboot                  | onboot 1                                                                             |
      | --start                   | start 1                                                                              |
      | --description 'loja'      | description "loja"                                                                   |

  Scenario: sem ISO
    When o operador cria a VM sem "--iso"
    Then o corpo não traz ide2 e o boot é "order=scsi0;net0"
    And o plano avisa que a VM nasce sem mídia de instalação`],
  ["Validação ao criar VM", "US-002, FR-003, NFR-001", "create", `Feature: Entrada inválida ao criar VM

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox vm create <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opções                                                                  | motivo                                                    |
      | --name web01 --storage local-lvm --disk 32                              | falta o nó em --node                                      |
      | --node pve1 --storage local-lvm --disk 32                               | falta o nome em --name                                    |
      | --node pve1 --name web01 --disk 32                                      | falta o armazenamento em --storage                        |
      | --node pve1 --name web01 --storage local-lvm                            | falta o tamanho do disco em --disk                        |
      | --node pve1 --name "web 01" --storage local-lvm --disk 32               | o nome aceita letras, números, hífen e ponto              |
      | --node pve9 --name web01 --storage local-lvm --disk 32                  | o nó "pve9" não existe                                    |
      | --node pve1 --name web01 --storage local --disk 32                      | o armazenamento "local" não aceita discos de VM           |
      | --node pve1 --name web01 --storage local-lvm --disk 0                   | o disco é um número inteiro de GiB a partir de 1          |
      | --node pve1 --name web01 --storage local-lvm --disk 32 --vmid 100       | o ID 100 já está em uso                                   |
      | --node pve1 --name web01 --storage local-lvm --disk 32 --iso local:iso/x.iso | a ISO não existe no armazenamento                    |
      | --node pve1 --name web01 --storage local-lvm --disk 32 --bridge vmbr9   | a bridge "vmbr9" não existe no nó pve1                    |
      | --node pve1 --name web01 --storage local-lvm --disk 32 --memory 8       | a memória é um número inteiro de MiB a partir de 16       |
      | --node pve1 --name web01 --storage local-lvm --disk 32 --bios uefi      | --bios aceita seabios ou ovmf                             |`],
  ["Plano e execução da criação de contêiner", "US-002, FR-004, NFR-002", "create", `Feature: Criar contêiner

  Scenario: plano
    When o operador roda "proxmox ct create --node pve1 --hostname app01 --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run"
    Then o plano mostra o ID livre, o nó, o nome, o template, 1 núcleo, 512 MiB, 512 MiB de swap, o disco de 8 GiB, a bridge "vmbr0", o endereço por DHCP e que o contêiner é não privilegiado
    And nenhuma requisição de escrita é feita

  Scenario: execução
    When o operador roda o mesmo command com "--vmid 200 --yes"
    Then o command envia POST /nodes/pve1/lxc com vmid 200, hostname "app01", ostemplate, cores 1, memory 512, swap 512, rootfs "local-lvm:8", net0 "name=eth0,bridge=vmbr0,ip=dhcp" e unprivileged 1
    And espera a tarefa terminar com "OK" e devolve o guest 200`],
  ["Rede, chave e opções do contêiner", "US-002, FR-004", "create", `Feature: Opções de um contêiner novo

  Scenario Outline: opção e campo enviado
    When o operador acrescenta <opção> à criação
    Then o corpo da requisição traz <enviado>

    Examples:
      | opção                                        | enviado                                                        |
      | --ip 192.168.1.50/24 --gateway 192.168.1.1   | net0 "name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1" |
      | --cores 2 --memory 1024 --swap 0             | cores 2, memory 1024 e swap 0                                  |
      | --ssh-public-key 'ssh-ed25519 AAAA... luiz'  | ssh-public-keys com a chave                                    |
      | --privileged                                 | unprivileged 0                                                 |
      | --nesting                                    | features "nesting=1"                                           |
      | --onboot --start                             | onboot 1 e start 1                                             |

  Scenario: sem chave pública
    When o operador cria o contêiner sem "--ssh-public-key"
    Then o plano avisa que o acesso será pelo console do nó, porque nenhuma senha é definida pelo SetupVibe`],
  ["Validação ao criar contêiner", "US-002, FR-004, NFR-001", "create", `Feature: Entrada inválida ao criar contêiner

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox ct create <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opções                                                             | motivo                                                 |
      | --node pve1 --hostname app01 --storage local-lvm --disk 8          | falta o template em --template                         |
      | --node pve1 --template T --storage local-lvm --disk 8              | falta o nome em --hostname                             |
      | --node pve1 --hostname app01 --template local:vztmpl/x.tar.zst --storage local-lvm --disk 8 | o template não existe no armazenamento |
      | --node pve1 --hostname app01 --template T --storage local --disk 8 | o armazenamento "local" não aceita discos de contêiner |
      | --node pve1 --hostname app01 --template T --storage local-lvm --disk 8 --ip 192.168.1.50 | o endereço é dhcp ou um CIDR, como 192.168.1.50/24 |
      | --node pve1 --hostname app01 --template T --storage local-lvm --disk 8 --gateway 192.168.1.1 | --gateway só vale com endereço fixo em --ip |
      | --node pve1 --hostname app01 --template T --storage local-lvm --disk 8 --ssh-public-key 'abc' | a chave pública não tem o formato do OpenSSH |
      | --node pve1 --hostname app01 --template T --storage local-lvm --disk 8 --vmid 100 | o ID 100 já está em uso |`],
  ["Falha e prazo da tarefa de criação", "US-002, FR-003, FR-004, NFR-002", "create", `Feature: Tarefa que não termina bem

  Scenario: tarefa termina com erro
    Given a tarefa de criação termina com "unable to create VM 150 - no such logical volume"
    When o operador cria a VM com "--yes"
    Then o command falha com a mensagem do Proxmox inteira e o UPID

  Scenario: prazo
    Given a tarefa não termina dentro do prazo
    When o operador cria o contêiner com "--yes"
    Then o command falha dizendo que a tarefa continua no Proxmox, com o UPID para acompanhar

  Scenario: recusa na hora
    When o Proxmox responde 403 com "Permission check failed (/vms/150, VM.Allocate)"
    Then o erro chega com a mensagem do Proxmox e a permissão que falta`],
  ["Alterar CPU e memória", "US-003, FR-005", "cfg", `Feature: Alterar recursos do guest

  Scenario: plano com o antes e o depois
    Given a VM 100 com 2 núcleos e 2048 MiB
    When o operador roda "proxmox guest set 100 --cores 4 --memory 4096 --dry-run"
    Then o plano mostra 2 → 4 núcleos e 2048 → 4096 MiB, sem requisição de escrita

  Scenario: execução manda só o que mudou
    When o operador roda "proxmox guest set 100 --cores 4 --yes"
    Then o command envia PUT /nodes/pve1/qemu/100/config com cores 4 e nenhum outro campo
    And o resultado devolve a configuração nova

  Scenario: guest ligado
    Given a VM 100 ligada
    Then o plano avisa que núcleos e memória podem valer só depois de reiniciar`],
  ["Nome, descrição, início automático e swap", "US-003, FR-005", "cfg", `Feature: Outras opções do guest

  Scenario Outline: opção e campo enviado
    When o operador roda "proxmox guest set <vmid> <opção> --yes"
    Then o command envia PUT no caminho de configuração do guest com <enviado>

    Examples:
      | vmid | opção                  | enviado               |
      | 100  | --name web02           | name "web02"          |
      | 200  | --name app02           | hostname "app02"      |
      | 100  | --description 'loja'   | description "loja"    |
      | 100  | --onboot true          | onboot 1              |
      | 100  | --onboot false         | onboot 0              |
      | 200  | --swap 1024            | swap 1024             |

  Scenario: contêiner usa o caminho do LXC
    When o operador roda "proxmox guest set 200 --memory 1024 --yes"
    Then a requisição é PUT /nodes/pve1/lxc/200/config`],
  ["Validação ao alterar o guest", "US-003, FR-005, NFR-001", "cfg", `Feature: Entrada inválida na alteração

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox guest set <vmid> <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | vmid | opções           | motivo                                              |
      | 999  | --cores 2        | o guest 999 não existe                              |
      | 100  |                  | nada a alterar                                      |
      | 100  | --cores 0        | os núcleos são um número inteiro a partir de 1      |
      | 100  | --memory dez     | a memória é um número inteiro de MiB a partir de 16 |
      | 100  | --swap 512       | --swap só vale para contêiner                       |
      | 100  | --onboot talvez  | --onboot aceita true ou false                       |

  Scenario: já está no valor pedido
    Given a VM 100 com 2 núcleos
    When o operador roda "proxmox guest set 100 --cores 2 --yes"
    Then nenhuma requisição de escrita é feita e a saída diz que nada mudou`],
  ["Aumentar o disco de uma VM", "US-003, FR-006, NFR-002", "cfg", `Feature: Aumentar disco

  Scenario: plano
    Given a VM 100 com o disco "scsi0" de 32 GiB
    When o operador roda "proxmox guest resize 100 --disk scsi0 --size +10G --dry-run"
    Then o plano mostra 32 → 42 GiB e avisa que o disco não pode ser diminuído depois
    And avisa que a partição e o sistema de arquivos de dentro da VM são aumentados à parte

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then o command envia PUT /nodes/pve1/qemu/100/resize com disk "scsi0" e size "+10G"
    And espera a tarefa quando o Proxmox devolve um UPID
    And o resultado devolve o disco com o tamanho novo`],
  ["Tamanho absoluto e disco de contêiner", "US-003, FR-006", "cfg", `Feature: Formas de pedir o tamanho

  Scenario: tamanho absoluto
    When o operador roda "proxmox guest resize 100 --disk scsi0 --size 50G --yes"
    Then o corpo traz size "50G" e o plano mostra 32 → 50 GiB

  Scenario: contêiner
    Given o contêiner 200 com o "rootfs" de 8 GiB
    When o operador roda "proxmox guest resize 200 --disk rootfs --size +4G --yes"
    Then a requisição é PUT /nodes/pve1/lxc/200/resize com disk "rootfs" e size "+4G"

  Scenario: resposta sem tarefa
    When o Proxmox responde sem UPID
    Then o command conclui sem esperar tarefa`],
  ["Validação ao aumentar o disco", "US-003, FR-006, NFR-001", "cfg", `Feature: Entrada inválida no disco

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox guest resize 100 <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opções                       | motivo                                                    |
      | --size +10G                  | falta o disco em --disk                                   |
      | --disk scsi0                 | falta o tamanho em --size                                 |
      | --disk scsi9 --size +10G     | o guest não tem o disco "scsi9"; os que existem são citados |
      | --disk scsi0 --size 10G      | o tamanho pedido é menor que o atual; o disco só aumenta  |
      | --disk scsi0 --size -5G      | o tamanho é um número de GiB, como 50G ou +10G            |
      | --disk scsi0 --size 32G      | o disco já tem esse tamanho                               |
      | --disk ide2 --size +1G       | "ide2" é uma mídia de CD, não um disco                    |`],
  ["Rotas de leitura de imagens e bridges", "US-004, FR-007, FR-001, FR-002", "api", `Feature: Leitura pela API do serviço

  Scenario: imagens
    When o cliente chama GET /api/v1/proxmox/casa/images com sessão
    Then a resposta é 200 com as imagens no mesmo formato de "proxmox image list --json"
    And os filtros kind, storage e node valem pela query

  Scenario: bridges
    When o cliente chama GET /api/v1/proxmox/casa/bridges?node=pve1
    Then a resposta é 200 com as bridges do nó

  Scenario: OpenAPI
    When o cliente lê o documento OpenAPI
    Then as duas rotas estão descritas`],
  ["Operações novas pela API", "US-004, FR-007, NFR-001", "api", `Feature: Escrita pela rota de operações

  Scenario Outline: commands aceitos
    When o cliente envia POST /api/v1/operations com o command <command>
    Then a operação é aceita e roda o command registrado

    Examples:
      | command               |
      | proxmox vm create     |
      | proxmox ct create     |
      | proxmox guest set     |
      | proxmox guest resize  |

  Scenario: entrada inválida
    When o cliente envia "proxmox vm create" sem o nó
    Then a operação termina com falha, a causa legível e nenhuma escrita no Proxmox

  Scenario: opção que não existe
    When o cliente envia "proxmox ct create" com a opção "password"
    Then a resposta é 400, porque senha não é aceita por nenhuma superfície`],
  ["Erros das rotas de imagens e bridges", "US-004, FR-007, NFR-001", "api", `Feature: Erros da API

  Scenario Outline: respostas de erro
    When o cliente chama <rota> <condição>
    Then a resposta é <status> com o código <código>

    Examples:
      | rota                                        | condição                 | status | código               |
      | GET /api/v1/proxmox/casa/images             | sem sessão               | 401    | session_required     |
      | GET /api/v1/proxmox/sumiu/images            | conexão que não existe   | 404    | connection_not_found |
      | GET /api/v1/proxmox/casa/images?kind=disco  | tipo inválido            | 400    | usage                |
      | GET /api/v1/proxmox/casa/bridges?node=pve9  | nó que não existe        | 404    | not_found            |
      | GET /api/v1/proxmox/casa/bridges            | servidor fora do ar      | 502    | unreachable          |`],
  ["Tools novas no MCP", "US-004, FR-008, FR-001, FR-002, NFR-003", "mcp", `Feature: Tools do MCP

  Scenario: registro
    When um cliente lista as tools por stdio e por HTTP
    Then aparecem "proxmox_images", "proxmox_bridges", "proxmox_guest_create" e "proxmox_guest_config"

  Scenario: imagens
    When o cliente chama "proxmox_images" com kind "iso"
    Then recebe as ISOs

  Scenario: bridges
    When o cliente chama "proxmox_bridges" com node "pve1"
    Then recebe as bridges do nó`],
  ["Plano por padrão e criação pelo MCP", "US-004, FR-008, NFR-002", "mcp", `Feature: Escrita pelo MCP

  Scenario: dry_run verdadeiro por padrão
    When o cliente chama "proxmox_guest_create" com kind "vm" e sem dry_run
    Then recebe o plano e nenhuma requisição de escrita é feita

  Scenario: criar de verdade
    When o cliente chama com kind "ct" e dry_run falso
    Then o contêiner é criado, a tarefa é esperada e o guest volta na resposta

  Scenario: alterar e aumentar disco
    When o cliente chama "proxmox_guest_config" com action "set" e depois com action "resize", com dry_run falso
    Then os commands executados são "proxmox guest set" e "proxmox guest resize"

  Scenario: sem campo de senha
    When o cliente lê o schema de "proxmox_guest_create"
    Then não há campo de senha, só a chave pública`],
  ["Paridade dos commands novos", "US-004, FR-008, NFR-003", "mcp", `Feature: Paridade

  Scenario: quatro edições e quatro superfícies
    When o teste de paridade lê o registro
    Then "proxmox image list", "proxmox bridges", "proxmox vm create", "proxmox ct create", "proxmox guest set" e "proxmox guest resize" aparecem na CLI, na TUI, na web e no MCP das edições remote, omarchy, linux e server

  Scenario: edição sem Proxmox
    When o teste lê uma edição sem o módulo Proxmox
    Then nenhuma das tools novas é registrada

  Scenario: contagem de tools
    When o teste conta as tools do Proxmox
    Then são quatro a mais que na spec 0093`],
  ["Formulário Nova VM na web", "US-004, FR-009, FR-003", "web", `Feature: Criar VM pela web

  Scenario: abrir
    When o operador ativa Nova VM no cabeçalho da lista de guests
    Then o formulário abre com os nós, os armazenamentos que aceitam discos de VM, as ISOs e as bridges do nó escolhido
    And os padrões são 2 núcleos, 2048 MiB e a bridge "vmbr0"

  Scenario: criar
    When o operador preenche nome, armazenamento, disco e ISO e confirma o plano
    Then a operação enviada é "proxmox vm create" com os mesmos campos
    And a lista mostra a VM nova depois do resultado

  Scenario: campos obrigatórios
    When o operador tenta avançar sem nome ou sem disco
    Then o formulário aponta o campo que falta e não envia nada

  Scenario: trocar o nó recarrega as bridges e as imagens
    When o operador escolhe outro nó
    Then as bridges e as ISOs passam a ser as desse nó`],
  ["Formulário Novo contêiner na web", "US-004, FR-009, FR-004", "web", `Feature: Criar contêiner pela web

  Scenario: abrir
    When o operador ativa Novo contêiner
    Then o formulário abre com os templates, os armazenamentos que aceitam discos de contêiner e as bridges do nó

  Scenario: endereço fixo
    When o operador troca DHCP por endereço fixo
    Then aparecem os campos de endereço com máscara e de gateway

  Scenario: criar
    When o operador preenche nome, template e disco, cola a chave pública e confirma o plano
    Then a operação enviada é "proxmox ct create" com os mesmos campos

  Scenario: sem campo de senha
    Then o formulário não tem campo de senha e explica o acesso pela chave ou pelo console do nó`],
  ["Editar recursos e aumentar disco na web", "US-004, FR-009, FR-005, FR-006", "web", `Feature: Configurar o guest pela web

  Scenario: editar
    When o operador abre Editar no detalhe de um guest
    Then o diálogo abre com núcleos, memória, nome, descrição e início automático atuais
    And o botão de atualizar fica desabilitado até algo mudar

  Scenario: enviar só o que mudou
    When o operador muda a memória e confirma o plano
    Then a operação enviada é "proxmox guest set" só com a memória

  Scenario: aumentar disco
    When o operador abre Aumentar num disco do detalhe, informa "+10" e confirma
    Then a operação enviada é "proxmox guest resize" com o disco e o tamanho "+10G"
    And o diálogo avisa que o disco não diminui depois

  Scenario: contêiner mostra swap
    When o guest é um contêiner
    Then o diálogo de edição mostra o campo de swap`],
  ["Estados dos formulários e progresso na web", "US-004, FR-009, NFR-002", "web", `Feature: Estados da criação

  Scenario: sem ISO
    Given nenhum armazenamento com ISO
    Then o formulário da VM permite seguir sem mídia e diz como enviar uma ISO

  Scenario: sem template
    Given nenhum template de contêiner
    Then o formulário do contêiner mostra o estado vazio com o próximo passo e não deixa criar

  Scenario: erro ao ler imagens ou bridges
    Then o formulário mostra o erro com a causa e a ação de tentar de novo

  Scenario: progresso e falha da tarefa
    When a operação de criação está rodando
    Then o diálogo mostra o progresso
    And, se a tarefa falhar, mostra a mensagem do Proxmox`],
  ["Criar VM e contêiner na TUI", "US-004, FR-010, FR-003, FR-004, NFR-003", "tui", `Feature: Criação na aba Proxmox

  Scenario: criar VM
    Given a aba Proxmox com a lista de guests
    When o operador aperta a tecla de criar e escolhe VM
    Then o formulário mostra nó, nome, núcleos, memória, armazenamento, disco, ISO e bridge, com escolha em lista para nó, armazenamento, ISO e bridge
    And, ao confirmar o plano, o command executado é "proxmox vm create" e o painel mostra o progresso e o resultado

  Scenario: criar contêiner
    When o operador escolhe Contêiner
    Then o formulário mostra template, endereço e chave pública, e o command executado é "proxmox ct create"

  Scenario: barra de teclas
    Then a barra de teclas mostra a tecla de criar, "?" e "q"

  Scenario Outline: tamanhos de referência
    When o formulário é desenhado em <tamanho>
    Then o quadro confere com a referência versionada

    Examples:
      | tamanho |
      | 80x24   |
      | 100x30  |
      | 120x40  |
      | 200x60  |`],
  ["Editar recursos e aumentar disco na TUI", "US-004, FR-010, FR-005, FR-006", "tui", `Feature: Configurar o guest pela TUI

  Scenario: editar
    Given um guest selecionado
    When o operador aperta a tecla de editar e muda os núcleos
    Then o formulário abre com os valores atuais e o command executado é "proxmox guest set" só com os núcleos

  Scenario: aumentar disco
    When o operador aperta a tecla de disco, escolhe o disco e informa "+10"
    Then o plano mostra o antes e o depois e o command executado é "proxmox guest resize"

  Scenario: contêiner
    When o guest é um contêiner
    Then o formulário de edição mostra swap e o disco oferecido é "rootfs"`],
  ["Validação e estados dos formulários da TUI", "US-004, FR-010, NFR-001", "tui", `Feature: Estados na TUI

  Scenario: campo obrigatório
    When o operador confirma o formulário da VM sem nome
    Then o formulário aponta o campo e nenhum command é executado

  Scenario: sem template
    Given nenhum template de contêiner
    Then a opção Contêiner mostra o estado vazio com o próximo passo

  Scenario: nada mudou
    When o operador confirma a edição sem mudar nada
    Then o formulário diz que nada mudou e nenhum command é executado

  Scenario: erro do command
    When o command falha
    Then o painel mostra a causa e mantém o formulário preenchido`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");

const FR = {
  "FR-001": "`proxmox image list` deve listar as ISOs e os templates de contêiner dos armazenamentos, com volume, nome do arquivo, tipo, armazenamento, nó e tamanho, e aceitar `--kind iso|template`, `--storage`, `--node`, `--connection` e `--json`.",
  "FR-002": "`proxmox bridges` deve listar as bridges de rede de um nó (`--node`) ou de todos, com nome, nó, se está ativa, endereço e comentário.",
  "FR-003": "`proxmox vm create` deve criar uma VM com `--node`, `--name`, `--storage` e `--disk <GiB>`, e aceitar `--vmid` (padrão: o próximo livre), `--cores` (2), `--memory <MiB>` (2048), `--iso <volume>`, `--bridge` (`vmbr0`), `--ostype` (`l26`), `--bios seabios|ovmf`, `--agent`, `--onboot`, `--start` e `--description`. Mostra o plano, pede confirmação (`--yes` dispensa), espera a tarefa do Proxmox e devolve o guest criado.",
  "FR-004": "`proxmox ct create` deve criar um contêiner com `--node`, `--hostname`, `--template <volume>`, `--storage` e `--disk <GiB>`, e aceitar `--vmid`, `--cores` (1), `--memory` (512), `--swap` (512), `--bridge` (`vmbr0`), `--ip dhcp|<CIDR>` (`dhcp`), `--gateway`, `--ssh-public-key`, `--privileged`, `--nesting`, `--onboot` e `--start`. Nenhuma superfície aceita senha.",
  "FR-005": "`proxmox guest set <vmid>` deve alterar `--cores`, `--memory`, `--name`, `--description`, `--onboot true|false` e, em contêiner, `--swap`, enviando só o que mudou. O plano mostra o antes e o depois.",
  "FR-006": "`proxmox guest resize <vmid> --disk <disco> --size <N>G|+<N>G` deve aumentar um disco da VM ou do contêiner, recusando diminuir, e esperar a tarefa quando o Proxmox devolver uma.",
  "FR-007": "A API do serviço deve expor `GET /api/v1/proxmox/:connection/images` e `GET /api/v1/proxmox/:connection/bridges`, e aceitar os quatro commands de escrita em `POST /api/v1/operations`, descritos no OpenAPI.",
  "FR-008": "O MCP deve registrar `proxmox_images`, `proxmox_bridges`, `proxmox_guest_create` e `proxmox_guest_config`, por stdio e HTTP, nas quatro edições com Proxmox. As tools de escrita vêm com `dry_run` verdadeiro.",
  "FR-009": "A web deve oferecer Nova VM e Novo contêiner na lista de guests e, no detalhe do guest, Editar e Aumentar disco, cada ação com plano, progresso e resultado.",
  "FR-010": "A aba Proxmox da TUI deve oferecer criar VM e contêiner, editar recursos e aumentar disco, com formulário, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; nó, armazenamento, imagem, bridge e ID são conferidos antes de escrever.",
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
  [32, "US-001", "Implementar a leitura das ISOs e dos templates dos armazenamentos e das bridges dos nós em `shared/proxmox/provision.ts`", ["FR-001", "FR-002", "NFR-001"], FILES.create, 0],
  [33, "US-002", "Implementar a criação de VM e de contêiner, com validação de nó, armazenamento, imagem, bridge e ID, plano, espera da tarefa e resultado, em `shared/proxmox/provision.ts`", ["FR-003", "FR-004", "NFR-001", "NFR-002"], FILES.create, 0],
  [34, "US-003", "Implementar a alteração de recursos (só o que mudou, com o antes e o depois) e o aumento de disco em `shared/proxmox/guest-config.ts`", ["FR-005", "FR-006", "NFR-001", "NFR-002"], FILES.cfg, 0],
  [35, "US-002", "Registrar os commands `proxmox image list`, `proxmox bridges`, `proxmox vm create`, `proxmox ct create`, `proxmox guest set` e `proxmox guest resize` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes`", ["FR-001", "FR-002", "FR-003", "FR-004", "FR-005", "FR-006"], FILES.create, 0],
  [36, "US-004", "Implementar as duas rotas de leitura em `shared/service/api/routes/proxmox.ts`, descrevê-las em `shared/service/api/openapi.ts` e aceitar os quatro commands de escrita em `shared/service/api/operations/catalog.ts`", ["FR-007", "NFR-001"], FILES.api, 0],
  [37, "US-004", "Registrar as quatro tools novas em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão", ["FR-008", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [38, "US-004", "Implementar o formulário de criação de VM e de contêiner em `web/src/modules/proxmox/GuestCreateForm.tsx`, com story, e os dados de imagens e bridges em `mockup/data/proxmox.ts`", ["FR-009", "FR-003", "FR-004"], FILES.web, 1],
  [39, "US-004", "Implementar a ação de edição do guest, que abre o diálogo com os valores atuais e libera o botão de atualizar quando algo mudou, em `web/src/modules/proxmox/GuestConfigDialog.tsx`, e o aumento de disco em `web/src/modules/proxmox/DiskResizeDialog.tsx`, com stories", ["FR-009", "FR-005", "FR-006"], FILES.web, 1],
  [40, "US-004", "Ligar Nova VM e Novo contêiner em `web/src/modules/proxmox/ProxmoxPage.tsx`, Editar e Aumentar disco em `web/src/modules/proxmox/GuestDetailPage.tsx`, as leituras em `web/src/lib/api.ts` e os textos em `web/src/i18n/web-messages.ts`", ["FR-009", "NFR-002"], FILES.web, 1],
  [41, "US-004", "Implementar os formulários de criação, de edição e de aumento de disco em `shared/tui/proxmox-create.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-010", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T042 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-007", "FR-008")}, US-004, FR-007, FR-008 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T043 [TEST] [US-004] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-004, NFR-003 — Depends: T042
${sub("bun run validate", 0)}`;

const spec = `# Especificação integrada: Proxmox VE: criar e configurar VM e contêiner

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0094 |
| Slug | 0094-proxmox-criar-configurar |
| Status | Draft |
| Effort | 9 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0093 com a criação de VM e de contêiner e a configuração de recursos: dois módulos de lógica novos, seis commands, duas rotas de leitura, quatro tools do MCP, três telas novas na web com mockup e Storybook, formulários novos na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmp4t |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (Nova VM, Novo contêiner, Editar e Aumentar disco na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0093 deixaram o SetupVibe 2 ler, ligar, clonar, copiar e
agendar o backup do que já existe no Proxmox. Para criar uma VM ou um
contêiner do zero, dar mais memória a uma máquina ou aumentar um disco, o
operador ainda precisa abrir a interface do Proxmox. Clonar só resolve
quando já existe um modelo. O Luiz pediu em 23/12/2026 o "suport total para
manipulação do proxmox tanto por api quando local" e "tudo que for possivel
fazer", e em 26/12/2026 mandou seguir o programa até o fim; a spec 0091
deixou a criação do zero e a edição da configuração para uma spec seguinte.

#### Resultado desejado

O operador vê as ISOs, os templates de contêiner e as bridges disponíveis,
cria uma VM a partir de uma ISO e um contêiner a partir de um template,
altera núcleos, memória, nome, descrição e início automático e aumenta um
disco, sempre com plano antes e com a tarefa do Proxmox acompanhada até o
fim. Tudo existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado.

#### Métricas de sucesso

- Uma VM e um contêiner são criados sem abrir a interface do Proxmox.
- Nenhuma requisição de escrita sai com nó, armazenamento, imagem, bridge ou
  ID inválido.
- Nenhuma superfície recebe ou guarda senha de contêiner.
- \`bun run validate\` e \`bun run docs:coverage\` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0093 em 26/12/2026:
  \`shared/proxmox/transport.ts\` faz \`request\` (\`GET\`, \`POST\`, \`PUT\`,
  \`DELETE\`) e \`update\`; \`shared/proxmox/actions.ts\` tem a trava por
  conexão (\`withConnectionLock\`) e a espera da tarefa (\`waitForTask\`);
  \`shared/proxmox/lifecycle.ts\` lê o próximo ID livre (\`nextId\`) e confere
  o nó de destino (\`checkTarget\`); \`shared/proxmox/resources.ts\` lê nós,
  guests, o detalhe com discos e redes e os armazenamentos com o conteúdo
  aceito (\`content\`).

#### Fontes e contexto consultados

- \`specs/completed/0090-proxmox-base/spec.md\`,
  \`specs/completed/0091-proxmox-snapshots-clone-remocao/spec.md\`,
  \`specs/completed/0093-proxmox-agendamento-backups/spec.md\` e os
  relatórios dos lotes.
- \`shared/proxmox/\`, \`shared/commands/proxmox.ts\`,
  \`shared/service/api/routes/proxmox.ts\`,
  \`shared/service/api/operations/catalog.ts\`, \`shared/mcp/tools.ts\`,
  \`shared/parity.ts\`, \`shared/tui/proxmox.ts\`,
  \`shared/tui/proxmox-form.ts\`, \`web/src/modules/proxmox/\`.

#### Documentação consultada

- API do Proxmox VE (\`/api2/json\`): criação de VM em
  \`POST /nodes/{node}/qemu\` (\`vmid\`, \`name\`, \`cores\`, \`memory\`,
  \`ostype\`, \`scsihw\`, \`scsi0\` como \`<armazenamento>:<GiB>\`, \`ide2\` como
  \`<volume>,media=cdrom\`, \`net0\` como \`virtio,bridge=<bridge>\`, \`boot\`,
  \`bios\`, \`machine\`, \`efidisk0\`, \`agent\`, \`onboot\`, \`start\`,
  \`description\`) e de contêiner em \`POST /nodes/{node}/lxc\` (\`vmid\`,
  \`hostname\`, \`ostemplate\`, \`cores\`, \`memory\`, \`swap\`, \`rootfs\`,
  \`net0\` como \`name=eth0,bridge=<bridge>,ip=<dhcp ou CIDR>,gw=<gateway>\`,
  \`ssh-public-keys\`, \`unprivileged\`, \`features\`, \`onboot\`, \`start\`); as
  duas devolvem o UPID da tarefa. Conteúdo de um armazenamento em
  \`GET /nodes/{node}/storage/{storage}/content?content=iso|vztmpl\`. Bridges
  em \`GET /nodes/{node}/network?type=any_bridge\`. Próximo ID em
  \`GET /cluster/nextid\`. Configuração em
  \`PUT /nodes/{node}/qemu|lxc/{vmid}/config\`. Disco em
  \`PUT /nodes/{node}/qemu|lxc/{vmid}/resize\` (\`disk\` e \`size\`), que só
  aumenta e pode devolver um UPID.
- \`pvesh get|create|set <caminho>\` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em \`research/\`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: criação do zero e configuração de recursos ficam nesta spec;
  discos e placas de rede adicionais, cloud-init, console, redes, cluster,
  usuários e firewall vão para as seguintes (DEC-001).
- Senha do contêiner: nenhuma superfície aceita; o acesso é pela chave
  pública ou pelo console do nó (DEC-002).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura das ISOs e dos templates de contêiner dos armazenamentos e das
  bridges dos nós.
- Criação de VM a partir de ISO (ou sem mídia) e de contêiner a partir de
  template.
- Alteração de núcleos, memória, nome, descrição, início automático e swap.
- Aumento de disco de VM e de contêiner.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições \`remote\`, \`omarchy\`,
  \`linux\` e \`server\`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Enviar ou baixar ISO e template para o armazenamento.
- Acrescentar, remover ou mover discos e placas de rede de um guest.
- Cloud-init, TPM, passagem de dispositivos e ajustes finos de CPU.
- Senha de root do contêiner e senha de usuário da VM.
- Converter guest em template.
- Console, redes, cluster, usuários e firewall do Proxmox.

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
  Proxmox real nem roda \`pvesh\`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Saber o que há para instalar e onde ligar (P1)

Como operador, quero ver as ISOs, os templates e as bridges disponíveis,
para escolher a imagem e a rede antes de criar uma máquina.

**Por que P1**: sem essa leitura a criação depende de decorar nomes de
volume.
**Teste independente**: \`image list --json\` trazer as ISOs e os templates e
\`bridges --node pve1 --json\` trazer as bridges.
**Requisitos**: FR-001, FR-002, NFR-001

#### US-002 — Criar VM e contêiner (P1)

Como operador, quero criar uma VM a partir de uma ISO e um contêiner a
partir de um template, para subir uma máquina nova sem abrir a interface do
Proxmox.

**Por que P1**: é a ação que falta para o ciclo de vida inteiro.
**Teste independente**: \`vm create ... --dry-run\` mostrar o plano e
\`ct create ... --yes\` enviar a criação e esperar a tarefa.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-002

#### US-003 — Ajustar recursos e disco (P2)

Como operador, quero mudar núcleos, memória, nome e início automático e
aumentar um disco, para acompanhar o crescimento da máquina.

**Por que P2**: é um ajuste sobre máquinas que já existem.
**Teste independente**: \`guest set 100 --cores 4 --yes\` enviar só os
núcleos e \`guest resize 100 --disk scsi0 --size 10G --yes\` recusar diminuir.
**Requisitos**: FR-005, FR-006, NFR-001, NFR-002

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as quatro tools novas aparecem no MCP e os
formulários de criação aparecem na web e na aba Proxmox da TUI.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

${acs}
### 7. Requisitos

#### Funcionais

${Object.entries(FR).map(([k, v]) => `- **${k}**: ${v}`).join("\n")}

#### Não funcionais

${Object.entries(NFR).map(([k, v]) => `- **${k}**: ${v}`).join("\n")}

#### Erros e casos-limite

- Armazenamento compartilhado aparece em mais de um nó: a imagem é listada
  uma vez por armazenamento, com um dos nós que o enxergam.
- VM com firmware \`ovmf\`: o disco EFI vai para o mesmo armazenamento do
  disco principal.
- Guest ligado na alteração de núcleos ou memória: o Proxmox pode deixar a
  mudança pendente até reiniciar; o plano avisa.
- Aumentar o disco não aumenta a partição nem o sistema de arquivos de
  dentro da VM; no contêiner o Proxmox aumenta o sistema de arquivos.
- Template de guest (\`template\` igual a 1): alterar recursos é permitido,
  aumentar disco é recusado com o motivo.
- Tarefa que passa do prazo continua no Proxmox: o erro traz o UPID.
- Token sem \`VM.Allocate\`, \`VM.Config.*\`, \`Datastore.AllocateSpace\`,
  \`Datastore.Audit\`, \`SDN.Use\` ou \`Sys.Audit\`: a ação falha com a
  permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo \`shared/proxmox/\` das specs 0090 a 0093 é a base: transporte com
leitura, criação, alteração e exclusão, conexões, leitura de nós, guests e
armazenamentos, próximo ID, espera de tarefa, plano e trava por conexão.

#### Arquitetura e módulos

- \`shared/proxmox/provision.ts\`: leitura de imagens e de bridges, plano e
  criação de VM e de contêiner, usando \`withConnectionLock\`, \`nextId\`,
  \`checkTarget\` e \`waitForTask\`.
- \`shared/proxmox/guest-config.ts\`: alteração de recursos e aumento de
  disco.
- \`shared/commands/proxmox.ts\`: os seis commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

\`shared/service/api/routes/proxmox.ts\` ganha as duas leituras; as escritas
seguem pela rota de operações.

#### Views e experiência

Web: \`GuestCreateForm\`, \`GuestConfigDialog\` e \`DiskResizeDialog\` em
\`web/src/modules/proxmox/\`, ligados em \`ProxmoxPage\` e \`GuestDetailPage\`.
TUI: formulários em \`shared/tui/proxmox-create.ts\`, ligados em
\`shared/tui/proxmox.ts\`.

#### Queries e repositórios

Nenhuma consulta nova ao \`service.db\`.

#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: a criação e o aumento de disco são tarefas do
Proxmox, esperadas pelo command.

#### Estrutura de arquivos

\`\`\`text
shared/proxmox/{provision,guest-config}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-create}.ts
shared/tests/proxmox-{guest-create,guest-config,create-api,create-mcp}.test.ts
shared/tests/tui-proxmox-create.test.ts
web/src/modules/proxmox/{GuestCreateForm,GuestConfigDialog,DiskResizeDialog}.tsx
web/tests/modules/proxmox-create.test.tsx
\`\`\`

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Guests, imagens e bridges vivem no Proxmox e são lidos
a cada chamada.

#### Estados e transições

A criação passa por plano, tarefa em andamento e guest criado (parado, ou
ligado com \`--start\`).

#### Migração e retenção

Não se aplica: nada é gravado no \`service.db\`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: Nova VM e Novo contêiner na lista de guests, Editar e Aumentar disco
no detalhe do guest, e as mesmas ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de \`web/src/components\`)
e da TUI (\`TUI.md\`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| \`/proxmox\` | conexões, nós, guests (com Nova VM e Novo contêiner), armazenamento, backups e agendamentos |
| \`/proxmox/:connection/guests/:vmid\` | detalhe do guest, com Editar e Aumentar disco |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

\`/proxmox\` → lista de guests → Nova VM ou Novo contêiner → plano →
progresso → a lista mostra o guest novo. \`/proxmox\` → linha do guest →
detalhe → Editar ou Aumentar disco → plano → resultado no detalhe.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  \`/proxmox\`, nas edições remote, omarchy, linux e server.
- **Menu**: cabeçalho da lista de guests — **Rótulo**: Nova VM — **Destino**:
  formulário de criação de VM.
- **Menu**: cabeçalho da lista de guests — **Rótulo**: Novo contêiner —
  **Destino**: formulário de criação de contêiner.
- **Menu**: detalhe do guest — **Rótulo**: Editar — **Destino**: diálogo de
  recursos.
- **Menu**: linha do disco no detalhe — **Rótulo**: Aumentar — **Destino**:
  diálogo de disco.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Nova VM: nó, nome, ID (vazio usa o próximo livre), núcleos, memória,
armazenamento, tamanho do disco, ISO (ou sem mídia), bridge, tipo de
sistema, firmware e os toggles de agente, início automático e ligar depois
de criar. Novo contêiner: nó, nome, ID, template, núcleos, memória, swap,
armazenamento, tamanho do disco, bridge, endereço (DHCP ou fixo com
gateway), chave pública e os toggles de privilegiado, aninhamento, início
automático e ligar depois de criar. Editar: núcleos, memória, nome,
descrição, início automático e, em contêiner, swap. Aumentar disco: disco e
quanto acrescentar ou o tamanho final.

#### Composição e disposição

Os formulários de criação abrem em painel lateral, com os campos em grupos
(Identificação, Recursos, Disco e imagem, Rede, Opções) e o resumo do plano
antes de confirmar. Editar e Aumentar disco abrem em diálogo. Em 390 px o
painel ocupa a tela inteira e os grupos ficam empilhados.

#### Blocos React e componentes selecionados

Os já existentes em \`web/src/components\` (painel lateral, diálogo de plano
das operações, formulário, toggle, seletor, estado vazio) e os do módulo
Proxmox das specs 0091 a 0093 (\`RadioCards\`, \`Meta\`). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando imagens e bridges, sem ISO, sem template, erro de leitura, campo
inválido, plano, tarefa em andamento, tarefa com falha e resultado. Ações
com nome acessível, foco visível e painel com foco preso.

#### Contrato CRUD

- **Operações**: criar, editar
- As telas usam o mesmo \`PageHeader\` reutilizável.
- **criar**: formulário de criação de VM e de contêiner, aberto pelos botões Nova VM e Novo contêiner — Tarefa: T038
- **editar**: ação de edição que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T039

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
código. O transporte é injetado, como nas specs 0090 a 0093: os testes usam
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

- Specs 0090 a 0093 (módulo \`shared/proxmox/\`), publicadas até a
  \`v2.0.0-dev.107\`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Criar a máquina no armazenamento ou na rede errada → plano com todos os
  valores antes de escrever e conferência de nó, armazenamento, imagem e
  bridge.
- ID em uso → conferido antes da criação; sem \`--vmid\`, vale o próximo livre
  do cluster.
- Aumento de disco não tem volta → o plano mostra o antes e o depois e avisa
  que o disco não diminui.
- Senha trafegando por argumento ou por agente → nenhuma superfície aceita
  senha.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem \`VM.Allocate\`, \`VM.Config.Disk\`, \`VM.Config.CPU\`,
  \`VM.Config.Memory\`, \`VM.Config.Network\`, \`VM.Config.Options\`,
  \`Datastore.AllocateSpace\`, \`Datastore.Audit\`, \`SDN.Use\` e \`Sys.Audit\`
  para o que for usar. A lista vem da documentação da API e não foi
  conferida num servidor.

### 17. Decisões

- **DEC-001**: esta spec cobre criação do zero, recursos básicos e aumento
  de disco; discos e placas adicionais, cloud-init, envio de ISO, console,
  redes e cluster vão para as seguintes — o conjunto inteiro passaria de
  sessenta tarefas.
- **DEC-002**: nenhuma superfície aceita senha de contêiner ou de VM — o
  segredo passaria por argumento, pelo corpo da operação e pelo contexto de
  um agente; o acesso é pela chave pública ou pelo console do nó.
- **DEC-003**: sem tabela nova — imagens, bridges e guests são lidos do
  Proxmox a cada chamada.
- **DEC-004**: \`vm create\` e \`ct create\` são commands separados, porque as
  opções diferem; alterar e aumentar disco valem para os dois tipos em
  \`guest set\` e \`guest resize\`, como \`guest show\`.
- **DEC-005**: a VM nasce com \`virtio-scsi-single\`, disco \`scsi0\`, placa
  \`virtio\` e, com \`ovmf\`, máquina \`q35\` e disco EFI no mesmo
  armazenamento — são os padrões do assistente do Proxmox para Linux.
- **DEC-006**: o contêiner nasce não privilegiado; \`--privileged\` é opção
  explícita.
- **DEC-007**: criação e aumento de disco pedem confirmação simples
  (\`--yes\` dispensa), sem texto digitado — não apagam dado; o aumento avisa
  no plano que não tem volta.
- **DEC-008**: o tamanho do disco é sempre em GiB inteiros, na criação e no
  aumento — uma unidade só em todas as superfícies.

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
console.log("spec escrita:", spec.split("\n").length, "linhas,", AC.length, "ACs");
