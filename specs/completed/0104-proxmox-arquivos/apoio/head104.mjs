// Gera a spec 0104 do SetupVibe (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-files.test.ts",
  wr: "shared/tests/proxmox-files-write.test.ts",
  api: "shared/tests/proxmox-files-api.test.ts",
  mcp: "shared/tests/proxmox-files-mcp.test.ts",
  web: "web/tests/modules/proxmox-files.test.tsx",
  tui: "shared/tests/tui-proxmox-files.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar imagens de disco e armazenamentos que aceitam envio", "US-001, FR-001", "st", `Feature: Imagens de disco

  Scenario: imagens de disco na lista
    Given o armazenamento "local" com "noble-server-cloudimg-amd64.qcow2" no conteúdo de importação
    When o operador roda "proxmox image list --kind disk --json"
    Then a saída traz o volume, o tipo "disk", o formato, o armazenamento, o nó e o tamanho

  Scenario: os três tipos juntos
    When o operador roda "proxmox image list"
    Then ISOs, modelos de contêiner e imagens de disco aparecem, cada um com o tipo

  Scenario: onde enviar
    When o operador roda "proxmox image targets --json"
    Then a saída traz, por nó, os armazenamentos que aceitam cada tipo e o espaço livre de cada um`],
  ["Listar os arquivos de cloud-init", "US-001, FR-001", "st", `Feature: Arquivos de cloud-init

  Scenario: lista
    Given o armazenamento "local" com os snippets "base-user.yaml" e "rede.yaml"
    When o operador roda "proxmox snippet list --json"
    Then a saída traz cada arquivo com o volume, o nome, o armazenamento, o nó, o tamanho e as máquinas que o usam

  Scenario: filtro
    When o operador roda "proxmox snippet list --storage local --node pve1"
    Then só os arquivos desse armazenamento e desse nó aparecem

  Scenario: nenhum armazenamento aceita snippets
    Then a saída diz isso e mostra como ligar o conteúdo num armazenamento de pasta`],
  ["Ler um arquivo de cloud-init e a ligação da máquina", "US-001, FR-001, NFR-002", "st", `Feature: Conteúdo e uso

  Scenario: conteúdo pela conexão local
    Given uma conexão local
    When o operador roda "proxmox snippet show local:snippets/base-user.yaml"
    Then a saída traz o conteúdo, com os valores de senha mascarados

  Scenario: conteúdo por token de API
    Given uma conexão por token de API
    Then o command diz que a API do Proxmox não entrega o conteúdo e mostra o caminho do arquivo no nó

  Scenario: sem máscara
    When o operador roda o command com "--reveal" num terminal
    Then o conteúdo vem inteiro, e essa opção não existe na API nem no MCP

  Scenario: máquina com arquivos próprios
    When o operador roda "proxmox guest cloudinit 100 --json"
    Then a saída traz, em "custom", o volume de cada parte (user, network, meta, vendor) e se o arquivo existe`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                         | motivo                                    |
      | proxmox snippet show local:snippets/nada.yaml   | o arquivo não existe, com os que existem  |
      | proxmox snippet show local:iso/debian.iso       | o volume não é um snippet                 |
      | proxmox snippet list --storage nada             | o armazenamento não existe                |
      | proxmox image list --kind disco                 | o tipo é inválido                         |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a lista traz os arquivos dos outros nós e avisa do nó que não respondeu`],
  ["Enviar um arquivo do computador", "US-002, FR-002, NFR-003", "wr", `Feature: Envio

  Scenario: plano
    When o operador roda "proxmox image upload ./debian-13.iso --node pve1 --storage local --dry-run"
    Then o plano mostra o arquivo, o tamanho, o tipo "iso", o destino e o espaço livre, e nada é enviado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /nodes/pve1/storage/local/upload em multipart, com content "iso", filename "debian-13.iso" e o arquivo em fluxo
    And o command acompanha a tarefa do Proxmox até o fim

  Scenario: tipo pela extensão
    Then ".iso" vai como "iso", ".tar.zst" como "vztmpl" e ".qcow2", ".raw" e ".vmdk" como "import"
    And um ".img" com "--kind disk" ganha a extensão do formato lido no começo do arquivo

  Scenario: soma de verificação
    When o operador passa "--checksum" e "--checksum-algorithm sha256"
    Then os dois vão na requisição, e o Proxmox recusa o arquivo que não bate

  Scenario: arquivo grande
    Then o arquivo é lido em fluxo, sem ser carregado inteiro na memória, e o progresso mostra os bytes enviados`],
  ["Baixar uma imagem de disco pela URL", "US-002, FR-002", "wr", `Feature: Imagem de disco por URL

  Scenario: plano
    When o operador roda "proxmox image download --node pve1 --storage local --kind disk --url <URL de uma .qcow2> --dry-run"
    Then o plano mostra o conteúdo "import" e o nome do arquivo

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/storage/local/download-url com content "import"

  Scenario: extensão que não é de disco
    Then "--kind disk" com uma ".iso" é recusado

  Scenario: armazenamento que não aceita importação
    Then o command recusa e mostra os que aceitam`],
  ["Criar um modelo a partir de uma imagem de nuvem", "US-002, FR-003, NFR-003", "wr", `Feature: Modelo de imagem de nuvem

  Scenario: plano
    When o operador roda "proxmox image template local:import/noble-server-cloudimg-amd64.qcow2 --vmid 9000 --name ubuntu-24-04 --storage local-lvm --dry-run"
    Then o plano mostra os passos: criar a máquina, importar o disco, pôr a unidade de cloud-init, o console serial e a ordem de boot, e converter em modelo
    And mostra a memória, os núcleos, a ponte e o tamanho do disco

  Scenario: execução
    When o operador confirma com "--yes"
    Then a criação é POST /nodes/pve1/qemu com scsi0 "local-lvm:0,import-from=local:import/noble-server-cloudimg-amd64.qcow2", ide2 "local-lvm:cloudinit", serial0 "socket", vga "serial0", boot "order=scsi0" e agent 1
    And depois vem POST /nodes/pve1/qemu/9000/template

  Scenario: disco maior
    When o operador passa "--disk-size 20"
    Then o disco é aumentado para 20 GiB antes da conversão

  Scenario: passo que falha
    Given a conversão falha
    Then o resultado diz que a máquina 9000 ficou criada e não é modelo, e mostra o command que termina o trabalho`],
  ["Escrever e remover arquivos de cloud-init", "US-002, FR-004, NFR-002", "wr", `Feature: Snippets

  Scenario: plano de escrita
    Given uma conexão local
    When o operador roda "proxmox snippet write base-user.yaml --storage local --from ./user.yaml --dry-run"
    Then o plano mostra o destino, o tamanho, se o arquivo já existe e as máquinas que o usam, sem o conteúdo

  Scenario: execução
    When o operador confirma com "--yes"
    Then o arquivo é gravado na pasta de snippets do armazenamento, com permissão restrita

  Scenario: arquivo que já existe
    Then o command pede "--overwrite", e o plano mostra as máquinas que o usam

  Scenario: remover arquivo em uso
    When o operador remove um arquivo usado por uma máquina
    Then o command recusa com as máquinas, e só segue com "--force"

  Scenario: por token de API
    Then escrever é recusado antes de qualquer requisição, com o caminho do arquivo no nó e o motivo
    And remover vale: a requisição é DELETE /nodes/pve1/storage/local/content/local:snippets/base-user.yaml`],
  ["Apontar a máquina para os arquivos próprios", "US-002, FR-004", "wr", `Feature: cicustom

  Scenario: plano com atual e novo
    When o operador roda "proxmox guest cloudinit set 100 --custom-user local:snippets/base-user.yaml --dry-run"
    Then o plano mostra a parte "user", o valor atual e o novo, e avisa que o arquivo próprio substitui o usuário, a senha e as chaves gerados

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/qemu/100/config com cicustom "user=local:snippets/base-user.yaml"

  Scenario: manter as outras partes
    Given a máquina com "network=local:snippets/rede.yaml"
    Then a requisição leva as duas partes

  Scenario: tirar uma parte
    When o operador roda "proxmox guest cloudinit set 100 --custom-user= --yes"
    Then a requisição leva só as partes que sobram, ou "delete" com "cicustom" quando não sobra nenhuma`],
  ["Remover uma imagem de disco", "US-002, FR-002, FR-003, NFR-003", "wr", `Feature: Remoção de imagem

  Scenario: plano
    When o operador roda "proxmox image remove local:import/noble-server-cloudimg-amd64.qcow2 --dry-run"
    Then o plano mostra o volume, o tamanho e os modelos criados a partir dele por "image template", que não dependem do arquivo

  Scenario: execução
    When o operador confirma com "--confirm local:import/noble-server-cloudimg-amd64.qcow2"
    Then a requisição é DELETE /nodes/pve1/storage/local/content/local:import/noble-server-cloudimg-amd64.qcow2

  Scenario: volume que não existe
    Then o command recusa com as imagens que existem`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003", "wr", `Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                                              | motivo                                      |
      | image upload ./nada.iso --node pve1 --storage local                 | o arquivo não existe                        |
      | image upload ./notas.txt --node pve1 --storage local                | a extensão não é de imagem                  |
      | image upload ./debian.iso --node pve1 --storage local-lvm           | o armazenamento não aceita ISO              |
      | image upload ./grande.iso --node pve1 --storage local (sem espaço)  | não há espaço livre                         |
      | image upload ./debian.iso --node pve1 --storage local (já existe)   | o arquivo já existe: use --overwrite        |
      | image upload ./x.iso --filename ../x.iso --node pve1 --storage local| o nome do arquivo é inválido                |
      | image template local:iso/debian.iso --vmid 9000                     | o volume não é uma imagem de disco          |
      | image template local:import/a.qcow2 --vmid 100                      | o id já está em uso                         |
      | image template local:import/a.qcow2 --vmid 9000 --storage local     | o armazenamento não aceita discos           |
      | snippet write a.txt --storage local --from ./a.txt                  | a extensão não é .yaml, .yml nem .json      |
      | snippet write a.yaml --storage local --from ./grande.yaml           | o arquivo passa de 1 MiB                    |
      | guest cloudinit set 100 --custom-user local:iso/debian.iso          | o volume não é um snippet                   |
      | guest cloudinit set 100 --custom-user local:snippets/nada.yaml      | o arquivo não existe                        |

  Scenario: erro do Proxmox
    Given o Proxmox recusa o envio
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Arquivos pela API do serviço", "US-003, FR-005", "api", `Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota            |
      | images          |
      | image-targets   |
      | snippets        |

  Scenario: conteúdo de um snippet
    Then GET /snippets/content com o volume responde o conteúdo mascarado, só com sessão, e numa conexão por token responde 409 com o caminho no nó

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Envio e operações pela API", "US-003, FR-005, NFR-002, NFR-003", "api", `Feature: Mudar pela API

  Scenario: envio em fluxo
    When o cliente envia POST /api/v1/proxmox/casa/images/upload com o arquivo no corpo e node, storage e filename na consulta
    Then o serviço repassa o arquivo em fluxo ao Proxmox, sem gravá-lo em disco nem guardá-lo na memória, e responde com a operação

  Scenario: operações aceitas
    When o cliente envia as operações de baixar imagem de disco, criar modelo, remover imagem, remover snippet e mudar os arquivos próprios da máquina
    Then elas entram na fila como as outras do Proxmox

  Scenario: conteúdo de snippet fora da rota de operações
    When o cliente pede "proxmox snippet write" pela rota de operações
    Then a resposta é 400: o conteúdo entra pela rota própria

  Scenario: escrever um snippet
    When o cliente envia PUT /api/v1/proxmox/local/snippets/content com o volume, o conteúdo e sessão
    Then o arquivo é gravado, e o conteúdo não entra no histórico nem no registro`],
  ["API: erros e limites", "US-003, FR-005, NFR-001, NFR-003", "api", `Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                         | status | código                |
      | a leitura sem sessão                           | 401    | session_required      |
      | a leitura de uma conexão inexistente           | 404    | connection_not_found  |
      | o conteúdo de um snippet inexistente           | 404    | not_found             |
      | um envio sem nome de arquivo                   | 400    | invalid_argument      |
      | um envio com extensão que não é de imagem      | 400    | invalid_argument      |
      | um snippet com mais de 1 MiB                   | 413    | too_large             |
      | o conteúdo de um snippet com chave de API      | 403    | session_required      |

  Scenario: envio interrompido
    Given o cliente fecha a conexão no meio
    Then o serviço cancela o envio ao Proxmox e a operação termina como cancelada

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools de arquivos no MCP", "US-003, FR-006, NFR-004", "mcp", `Feature: Arquivos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_files" e "proxmox_files_action" aparecem e o total é 95

  Scenario: leitura
    When o cliente chama "proxmox_files" com o recurso "images"
    Then o resultado traz as imagens como o command

  Scenario: os outros recursos
    Then "targets" e "snippets" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações sem conteúdo de arquivo", "US-003, FR-006, NFR-002", "mcp", `Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_files_action" para criar um modelo a partir de uma imagem
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o modelo é criado

  Scenario: envio por caminho
    When o cliente pede o envio de um arquivo pelo caminho na máquina do SetupVibe
    Then o arquivo é enviado em fluxo, e o conteúdo não passa pelo agente

  Scenario: conteúdo de snippet
    Then a tool não lê nem recebe o conteúdo de um snippet: lista, grava a partir de um caminho e remove
    And o esquema não tem campo de conteúdo, e uma chamada com um é recusada sem repetir o valor`],
  ["MCP: edições, paridade e limites", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands novos de imagem e de snippet nas quatro edições e nas quatro superfícies

  Scenario: sobrescrever e forçar
    Then o MCP não tem "overwrite" nem "force": o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_files_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                          | motivo                          |
      | um recurso sem ação                 | falta a ação                    |
      | dry_run falso sem confirm           | falta a confirmação             |
      | um caminho com extensão não aceita  | a extensão não é de imagem      |`],
  ["Web: imagens de disco e arquivos de cloud-init", "US-003, FR-007", "web", `Feature: Imagens e snippets na página do Proxmox

  Scenario: imagens de disco
    When o operador abre /proxmox
    Then a seção de imagens mostra ISOs, modelos de contêiner e imagens de disco, com o tipo, e os botões Enviar e Criar modelo

  Scenario: arquivos de cloud-init
    Then a seção Arquivos de cloud-init mostra a lista em tabela com a coluna ID, o armazenamento, o nó, o tamanho e as máquinas que usam

  Scenario: detalhe
    When o operador abre um arquivo
    Then o detalhe mostra o conteúdo mascarado em fonte mono e as máquinas que o usam

  Scenario: conexão por token
    Then o detalhe diz que o conteúdo só é lido pela conexão local e mostra o caminho no nó`],
  ["Web: enviar, criar modelo e editar arquivos", "US-003, FR-007, NFR-002", "web", `Feature: Mudar pela web

  Scenario: enviar um arquivo
    When o operador escolhe um arquivo, o nó e o armazenamento
    Then o plano aparece, o envio vai para a rota de envio em fluxo e a barra mostra os bytes enviados, com Cancelar

  Scenario: criar modelo
    When o operador escolhe a imagem, o id, o nome e o armazenamento
    Then o plano mostra os passos e a operação "proxmox image template" é enviada

  Scenario: escrever um arquivo de cloud-init
    When o operador escreve o conteúdo e confirma
    Then o envio vai para a rota própria, não para a rota de operações

  Scenario: apontar a máquina
    Then no cloud-init da máquina, cada parte tem uma lista dos arquivos, e a operação leva só o que mudou`],
  ["Web: estados e proteções", "US-003, FR-007, NFR-001, NFR-003", "web", `Feature: Estados

  Scenario: arquivo que já existe
    Then o plano recusado mostra o toggle que envia "overwrite", com as máquinas que usam o arquivo

  Scenario: remover arquivo em uso
    Then o plano recusado mostra as máquinas e o toggle que envia "force"

  Scenario: envio interrompido
    Then Cancelar interrompe o envio, e fechar a aba durante o envio pede confirmação

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nenhum armazenamento que aceite o tipo, sem espaço, extensão recusada, plano recusado, enviando, erro do Proxmox e resultado`],
  ["TUI: imagens de disco e arquivos de cloud-init", "US-003, FR-008", "tui", `Feature: Arquivos na aba Proxmox da TUI

  Scenario: imagens
    When o operador abre as imagens
    Then a lista traz ISOs, modelos de contêiner e imagens de disco, com o tipo, e as ações de enviar e de criar modelo

  Scenario: arquivos de cloud-init
    When o operador aperta a tecla dos arquivos de cloud-init
    Then a tela mostra a lista com armazenamento, nó, tamanho e uso, e o painel com o conteúdo mascarado

  Scenario: conexão por token
    Then o painel diz que o conteúdo só é lido pela conexão local e mostra o caminho no nó`],
  ["TUI: enviar, criar modelo e editar arquivos", "US-003, FR-008, NFR-002", "tui", `Feature: Mudar pela TUI

  Scenario: enviar
    When o operador digita o caminho do arquivo e escolhe o destino
    Then a ação segue plano, confirmação, progresso com os bytes enviados e resultado

  Scenario: criar modelo
    Then o formulário pede a imagem, o id, o nome e o armazenamento, e o plano mostra os passos

  Scenario: escrever um arquivo de cloud-init
    Then o formulário pede o nome e o caminho do arquivo de origem, e o plano não mostra o conteúdo

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-008, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then sobrescrever um arquivo e remover um arquivo em uso pedem a confirmação a mais

  Scenario: quadros de referência
    Then a lista de imagens com as de disco, a tela dos arquivos de cloud-init, o formulário de modelo e o progresso do envio têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
