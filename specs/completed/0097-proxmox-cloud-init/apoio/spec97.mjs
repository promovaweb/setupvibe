// Gera a spec 0097 do SetupVibe (Proxmox: cloud-init) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  ci: "shared/tests/proxmox-cloudinit.test.ts",
  drv: "shared/tests/proxmox-cloudinit-drive.test.ts",
  api: "shared/tests/proxmox-cloudinit-api.test.ts",
  mcp: "shared/tests/proxmox-cloudinit-mcp.test.ts",
  web: "web/tests/modules/proxmox-cloudinit.test.tsx",
  tui: "shared/tests/tui-proxmox-cloudinit.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Leitura do cloud-init de uma VM", "US-001, FR-001", "ci", `Feature: Ver o cloud-init de uma VM

  Scenario: VM configurada
    Given a VM 100 com a unidade de cloud-init em "ide2", o usuário "deploy", duas chaves SSH, "ipconfig0" com "ip=192.168.1.10/24,gw=192.168.1.1" e o servidor de nomes "1.1.1.1"
    When o operador roda "proxmox guest cloudinit 100 --json"
    Then a saída traz a unidade, o usuário, as duas chaves com tipo, comentário e impressão digital, a rede de "net0" com endereço e gateway, o servidor de nomes e a atualização de pacotes ligada

  Scenario: saída em texto
    When o operador roda "proxmox guest cloudinit 100"
    Then a saída mostra uma linha por campo e uma linha por placa de rede

  Scenario: placa sem configuração
    Given a VM tem "net1" sem "ipconfig1"
    Then "net1" aparece como sem configuração de rede`],
  ["Leitura: sem unidade, contêiner e mudanças pendentes", "US-001, FR-001, NFR-001", "ci", `Feature: Casos da leitura do cloud-init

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
      | 999  | a máquina 999 não existe                      |`],
  ["A leitura nunca mostra a senha", "US-001, FR-001, NFR-002", "ci", `Feature: Senha fora da leitura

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
    Then o campo "cloudInit" traz os mesmos dados, sem o valor da senha`],
  ["Plano de alterar o cloud-init", "US-001, FR-002", "ci", `Feature: Planejar a mudança do cloud-init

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
    Then o command diz que nada mudou e não escreve`],
  ["Cloud-init gravado e imagem regenerada", "US-001, FR-002", "ci", `Feature: Gravar o cloud-init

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
    Then a requisição leva ciupgrade 0`],
  ["Chaves SSH", "US-001, FR-002, NFR-001", "ci", `Feature: Chaves públicas de SSH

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
      | ssh-ed25519 AAAA... a --no-ssh-keys       | --ssh-key e --no-ssh-keys não andam juntos      |`],
  ["Rede por placa", "US-001, FR-002, NFR-001", "ci", `Feature: Endereço de cada placa de rede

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
      | --ip6 net0=192.168.1.20/24         | o endereço não é IPv6                         |`],
  ["Alteração: entradas recusadas antes de escrever", "US-001, FR-002, NFR-001", "ci", `Feature: Validar a mudança do cloud-init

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
    Then a configuração é gravada, a imagem não é regenerada e o resultado avisa que falta a unidade`],
  ["Senha: nenhuma opção aceita, só a retirada", "US-001, FR-002, NFR-002", "ci", `Feature: Senha do cloud-init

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
    Then o command diz que nada mudou e não escreve`],
  ["Plano da unidade de cloud-init", "US-002, FR-003", "drv", `Feature: Planejar a unidade de cloud-init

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
    Then o plano mostra a unidade, o volume que será apagado e que os campos gravados ficam`],
  ["Unidade criada e removida", "US-002, FR-003", "drv", `Feature: Executar a mudança da unidade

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
    Then o command falha com a mensagem do Proxmox e o UPID`],
  ["Unidade: entradas recusadas", "US-002, FR-003, NFR-001", "drv", `Feature: Validar a unidade de cloud-init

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
      | 200 --storage local-lvm                   | contêiner não usa cloud-init                             |`],
  ["Imagem regenerada", "US-002, FR-004", "drv", `Feature: Regenerar a imagem do cloud-init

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
    Then a imagem é gerada mesmo assim e o resultado diz que não havia mudança pendente`],
  ["Configuração gerada, sem a senha", "US-002, FR-004, NFR-002", "drv", `Feature: Ver a configuração que o cloud-init recebe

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
    Then o tipo é "user"`],
  ["Regenerar e configuração gerada: recusas", "US-002, FR-004, NFR-001", "drv", `Feature: Validar regenerar e a leitura da configuração gerada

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
    Then nenhuma das entradas inválidas gera requisição de escrita`],
  ["Operações do cloud-init pela API", "US-003, FR-005", "api", `Feature: Cloud-init pela API do serviço

  Scenario: plano e execução de alterar
    When o cliente envia POST /api/v1/operations com o command "proxmox guest cloudinit set", o vmid 100 e o usuário "admin"
    Then a resposta é 201 com o plano
    And a execução da operação grava a configuração e regenera a imagem

  Scenario: unidade e regenerar
    When o cliente envia as operações "proxmox guest cloudinit drive" e "proxmox guest cloudinit regenerate"
    Then cada uma responde 201 com o próprio plano

  Scenario: OpenAPI
    When o cliente lê GET /api/v1/openapi.json
    Then as três operações e a leitura da configuração gerada estão descritas`],
  ["Leituras do cloud-init pela API, sem a senha", "US-003, FR-005, NFR-002", "api", `Feature: Ler o cloud-init pela API

  Scenario: detalhe do guest
    When o cliente lê GET /api/v1/proxmox/casa/guests/100
    Then a resposta traz "cloudInit" com a unidade, o usuário, as chaves, as redes, os campos pendentes e "passwordSet"
    And o valor de "cipassword" não aparece em nenhum campo

  Scenario: contêiner
    When o cliente lê o detalhe do contêiner 200
    Then "cloudInit" é nulo

  Scenario: configuração gerada
    When o cliente lê GET /api/v1/proxmox/casa/guests/100/cloudinit-dump?type=user
    Then a resposta traz o tipo e o texto, com a senha mascarada`],
  ["API: entradas recusadas", "US-003, FR-005, NFR-001", "api", `Feature: Validar o cloud-init pela API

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
    Then a resposta é 400 "invalid_argument" e o valor não é repetido na resposta`],
  ["Tools do cloud-init no MCP", "US-003, FR-006, NFR-003", "mcp", `Feature: Cloud-init pelo MCP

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
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: plano por padrão e confirmação", "US-003, FR-006", "mcp", `Feature: Escritas do cloud-init pelo MCP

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
      | regenerate | proxmox guest cloudinit regenerate    |`],
  ["MCP: edições, paridade e senha fora", "US-003, FR-006, NFR-002, NFR-003", "mcp", `Feature: Paridade do cloud-init no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os cinco commands do cloud-init nas quatro edições com Proxmox, com a tool de cada um

  Scenario: a tool não tem campo de senha
    Then o esquema de "proxmox_guest_cloudinit_action" não tem "password" nem "cipassword"
    And uma chamada com esse campo é recusada sem repetir o valor

  Scenario: leitura sem a senha
    Then o resultado de "proxmox_guest_cloudinit" traz "passwordSet" e nunca o valor`],
  ["Web: seção Cloud-init e edição", "US-003, FR-007", "web", `Feature: Cloud-init no detalhe da VM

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
    Then a operação leva a opção de IP de "net0" com os dois valores`],
  ["Web: unidade, regenerar e configuração gerada", "US-003, FR-007", "web", `Feature: Ações do cloud-init na web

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
    Then a operação "proxmox guest cloudinit drive" é enviada com remove`],
  ["Web: estados, erros e senha", "US-003, FR-007, NFR-001, NFR-002", "web", `Feature: Estados do cloud-init na web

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
    Then Adicionar unidade explica e não deixa seguir`],
  ["TUI: leitura e edição do cloud-init", "US-003, FR-008", "tui", `Feature: Cloud-init na aba Proxmox da TUI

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
    Then a tela do cloud-init e o formulário têm quadros em 80x24, 100x30, 120x40 e 200x60`],
  ["TUI: unidade, regenerar e configuração gerada", "US-003, FR-008", "tui", `Feature: Ações do cloud-init na TUI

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
    Then o plano mostra o volume que será apagado`],
  ["TUI: recusas, teclas e paridade", "US-003, FR-008, NFR-001, NFR-003", "tui", `Feature: Limites do cloud-init na TUI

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
    Then os cinco commands do cloud-init têm a tecla da TUI em "shared/parity.ts"`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox guest cloudinit <vmid>` deve mostrar o cloud-init de uma VM: a unidade, o usuário, se há senha (`passwordSet`), as chaves públicas de SSH com tipo, comentário, impressão digital e o texto público de cada uma (`key`), a rede de cada placa, o servidor de nomes, o domínio de busca, a atualização de pacotes e os campos que mudaram depois da última imagem. O detalhe do guest passa a trazer `cloudInit` (nulo em contêiner).",
  "FR-002": "`proxmox guest cloudinit set <vmid>` deve gravar `--user`, `--ssh-key` (repetível, troca a lista) ou `--no-ssh-keys`, `--ip <placa>=<dhcp|endereço/tamanho[,gw=<gateway>]>` e `--ip6 <placa>=<auto|dhcp|endereço/tamanho[,gw=<gateway>]>` (repetíveis), `--nameserver`, `--searchdomain`, `--upgrade on|off` e `--clear-password`; valor vazio tira o campo. Mostra o plano com o valor atual e o novo, pede confirmação (`--yes` dispensa) e, quando a VM tem a unidade, regenera a imagem depois de gravar (`--no-regenerate` dispensa).",
  "FR-003": "`proxmox guest cloudinit drive <vmid>` deve criar a unidade de cloud-init com `--storage <armazenamento>` na posição de `--drive` (padrão: `ide2`, ou a próxima posição livre) ou removê-la com `--remove`, apagando o volume dela. Mostra o plano, pede confirmação e espera a tarefa.",
  "FR-004": "`proxmox guest cloudinit regenerate <vmid>` deve gerar de novo a imagem do cloud-init, com plano e confirmação, e `proxmox guest cloudinit dump <vmid> --type user|network|meta` deve mostrar a configuração que a VM recebe, com a senha mascarada.",
  "FR-005": "A API do serviço deve aceitar `proxmox guest cloudinit set`, `drive` e `regenerate` em `POST /api/v1/operations`, trazer `cloudInit` no detalhe do guest, servir `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_guest_cloudinit` (leitura, com `dump` opcional) e `proxmox_guest_cloudinit_action` (ações `set`, `drive` e `regenerate`), por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.",
  "FR-007": "A web deve mostrar a seção Cloud-init no detalhe da VM, com Editar, Adicionar unidade, Remover unidade, Regenerar imagem e Ver configuração, cada escrita com plano, progresso e resultado.",
  "FR-008": "A aba Proxmox da TUI deve oferecer a leitura e a edição do cloud-init, a unidade, a regeneração e a configuração gerada, com escolha em lista, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, placa, endereço, chave, armazenamento e posição são conferidos antes de escrever.",
  "NFR-002": "a senha do cloud-init nunca entra nem sai: nenhuma superfície aceita senha, a leitura traz só `passwordSet` e a configuração gerada sai com a senha mascarada, também no registro de operações.",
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
  [28, "US-001", "Implementar a leitura do cloud-init, a validação e o plano da alteração e a gravação com a regeneração em `shared/proxmox/cloudinit.ts`, e `cloudInit` no detalhe do guest em `shared/proxmox/resources.ts`", ["FR-001", "FR-002", "NFR-001", "NFR-002"], FILES.ci, 0],
  [29, "US-002", "Implementar a criação e a remoção da unidade, a regeneração da imagem e a leitura da configuração gerada com a senha mascarada em `shared/proxmox/cloudinit.ts`", ["FR-003", "FR-004", "NFR-001", "NFR-002"], FILES.drv, 0],
  [30, "US-001", "Registrar os commands `proxmox guest cloudinit`, `cloudinit set`, `cloudinit drive`, `cloudinit regenerate` e `cloudinit dump` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.ci, 0],
  [31, "US-003", "Aceitar os três commands de escrita em `shared/service/api/operations/catalog.ts`, expor `cloudInit` no esquema do guest e a rota `cloudinit-dump` em `shared/service/api/routes/proxmox.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001", "NFR-002"], FILES.api, 0],
  [32, "US-003", "Registrar as tools `proxmox_guest_cloudinit` e `proxmox_guest_cloudinit_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão", ["FR-006", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [33, "US-003", "Implementar a ação de edição do cloud-init, que abre com os valores atuais, em `web/src/modules/proxmox/GuestCloudInitDialog.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "FR-002"], FILES.web, 1],
  [34, "US-003", "Implementar a seção em `web/src/modules/proxmox/GuestCloudInitSection.tsx`, a unidade em `web/src/modules/proxmox/CloudInitDriveDialog.tsx` e a configuração gerada em `web/src/modules/proxmox/CloudInitDumpDialog.tsx`, com stories", ["FR-007", "FR-003", "FR-004"], FILES.web, 1],
  [35, "US-003", "Ligar a seção em `web/src/modules/proxmox/GuestDetailPage.tsx`, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/i18n/web-messages.ts`", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [36, "US-003", "Implementar as telas do cloud-init em `shared/tui/proxmox-cloudinit.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T037 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-003, FR-005, FR-006 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T038 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-003, NFR-003 — Depends: T037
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0096") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-26 | 7 | Estimativa inicial: módulo novo de cloud-init em cinco superfícies, com a regra da senha, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
