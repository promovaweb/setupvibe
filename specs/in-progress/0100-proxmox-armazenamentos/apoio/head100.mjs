// Gera a spec 0100 do SetupVibe (Proxmox: armazenamentos) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-storage.test.ts",
  wr: "shared/tests/proxmox-storage-write.test.ts",
  api: "shared/tests/proxmox-storage-api.test.ts",
  mcp: "shared/tests/proxmox-storage-mcp.test.ts",
  web: "web/tests/modules/proxmox-storage.test.tsx",
  tui: "shared/tests/tui-proxmox-storage.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar os armazenamentos definidos", "US-001, FR-001", "st", `Feature: Armazenamentos do Proxmox

  Scenario: lista
    Given a conexão "casa" com os armazenamentos "local", "local-lvm", "nas" e "pbs"
    When o operador roda "proxmox storage list --json"
    Then a saída traz cada armazenamento com tipo, conteúdos aceitos, nós em que vale, se é compartilhado e se está ligado
    And, por nó, o estado, o total, o usado e o livre

  Scenario: filtros
    When o operador roda "proxmox storage list --type nfs --content backup"
    Then a saída traz só os armazenamentos desse tipo que aceitam esse conteúdo

  Scenario: desligado ou inacessível
    Then um armazenamento desligado aparece como desligado, e um que não responde num nó aparece como inativo nesse nó`],
  ["Detalhe de um armazenamento", "US-001, FR-001", "st", `Feature: Detalhe do armazenamento

  Scenario: pasta
    When o operador roda "proxmox storage show local"
    Then a saída mostra o caminho, os conteúdos, os nós e a retenção de backups

  Scenario: NFS
    When o operador roda "proxmox storage show nas"
    Then a saída mostra o servidor, a exportação e as opções de montagem

  Scenario: Proxmox Backup Server
    When o operador roda "proxmox storage show pbs"
    Then a saída mostra o servidor, o datastore, o usuário, o namespace e a impressão digital

  Scenario: quem usa
    Then o detalhe lista quantos discos de máquinas, imagens e backups estão no armazenamento, por nó`],
  ["O segredo nunca aparece na leitura", "US-001, FR-001, NFR-002", "st", `Feature: Leitura sem segredo

  Scenario: campos de segredo
    Given o armazenamento "pbs" tem senha e chave de criptografia gravadas
    When o operador lê o detalhe
    Then a saída diz só que há senha e que há chave de criptografia
    And nenhum valor de segredo aparece, em texto ou em JSON

  Scenario: CIFS
    Then o detalhe de um armazenamento CIFS traz o usuário e diz só que há senha

  Scenario: erro do Proxmox que cita um segredo
    Then a mensagem sai com o valor mascarado`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                | motivo                                        |
      | proxmox storage show nada              | o armazenamento não existe, com os que existem |
      | proxmox storage list --type fita       | o tipo é inválido, com os aceitos             |
      | proxmox storage list --content tudo    | o conteúdo é inválido, com os aceitos         |
      | proxmox storage list --node pve9       | o nó não existe, com os que existem           |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a lista sai com os nós online e diz quais estão offline`],
  ["Criar armazenamento de pasta e NFS", "US-002, FR-002", "wr", `Feature: Criar armazenamento sem segredo

  Scenario: plano
    When o operador roda "proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup,iso --dry-run"
    Then o plano mostra o nome, o tipo, o servidor, a exportação e os conteúdos
    And nada é gravado

  Scenario: NFS
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /storage com storage "nas", type "nfs", server, export e content "backup,iso"

  Scenario: pasta
    When o operador roda "proxmox storage create dados --type dir --path /mnt/dados --content images,rootdir --nodes pve1 --yes"
    Then a requisição leva type "dir", path, content e nodes "pve1"

  Scenario: conteúdo padrão
    Then sem "--content" vale o conteúdo padrão do tipo, e o plano diz qual é`],
  ["Criar armazenamento com segredo", "US-002, FR-002, NFR-002", "wr", `Feature: Criar CIFS e Proxmox Backup Server

  Scenario: Proxmox Backup Server com a senha pela entrada
    When o operador roda "proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore casa --username backup@pbs --fingerprint AA:BB --password-stdin --yes" com a senha na entrada padrão
    Then a requisição leva type "pbs", server, datastore, username, fingerprint e a senha
    And a senha não aparece no plano, no resultado, no registro nem no histórico

  Scenario: CIFS com a senha por variável de ambiente
    When o operador roda "proxmox storage create smb --type cifs --server 10.0.0.5 --share pve --username pve --password-env SMB_PASS --yes"
    Then a requisição leva a senha lida da variável

  Scenario: senha como valor de opção
    When o operador escreve a senha como valor de uma opção
    Then o command recusa sem repetir o valor

  Scenario: sem senha
    When o operador cria um armazenamento de Proxmox Backup Server sem informar a senha
    Then o command recusa e diz as duas formas de informar`],
  ["Criar sobre o que já existe no nó", "US-002, FR-002", "wr", `Feature: Armazenamento sobre LVM e ZFS que já existem

  Scenario: LVM
    When o operador roda "proxmox storage create vg1 --type lvm --vgname vg1 --content images --yes"
    Then a requisição leva type "lvm" e vgname "vg1"

  Scenario: LVM thin
    When o operador roda "proxmox storage create thin1 --type lvmthin --vgname pve --thinpool data --yes"
    Then a requisição leva type "lvmthin", vgname e thinpool

  Scenario: ZFS
    When o operador roda "proxmox storage create tank --type zfspool --pool tank/vm --yes"
    Then a requisição leva type "zfspool" e pool

  Scenario: o SetupVibe não cria o que está por baixo
    Then o plano diz que o grupo de volumes ou o pool precisa existir no nó, e nada é formatado`],
  ["Alterar um armazenamento", "US-002, FR-002", "wr", `Feature: Alterar armazenamento

  Scenario: plano com atual e novo
    Given "nas" aceita "backup,iso"
    When o operador roda "proxmox storage set nas --content backup,iso,vztmpl --dry-run"
    Then o plano mostra o valor atual e o novo de cada campo

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /storage/nas com content e o digest lido

  Scenario: desligar e ligar
    When o operador roda "proxmox storage set nas --disable --yes"
    Then a requisição leva disable 1, e "--enable" tira o campo

  Scenario: tirar um campo
    When o operador roda "proxmox storage set nas --nodes= --yes"
    Then a requisição leva "delete" com "nodes"

  Scenario: nada mudou
    Then o command diz que nada mudou e não envia requisição`],
  ["Remover um armazenamento", "US-002, FR-002, NFR-003", "wr", `Feature: Remover a definição

  Scenario: plano
    When o operador roda "proxmox storage remove nas --dry-run"
    Then o plano diz que só a definição sai do Proxmox e que os dados ficam onde estão

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é DELETE /storage/nas

  Scenario: em uso
    Given máquinas têm disco em "local-lvm"
    When o operador roda "proxmox storage remove local-lvm --yes"
    Then o command recusa e lista as máquinas com disco nele

  Scenario: usado por agendamento de backup
    Given um agendamento grava em "nas"
    Then o plano avisa que o agendamento fica sem destino`],
  ["Trocar o segredo e proteger o que é do sistema", "US-002, FR-002, NFR-002, NFR-003", "wr", `Feature: Segredo e armazenamentos do sistema

  Scenario: trocar a senha
    When o operador roda "proxmox storage set pbs --password-stdin --yes" com a senha nova na entrada padrão
    Then a requisição leva a senha, e o plano diz só que a senha é trocada

  Scenario: armazenamento local
    When o operador roda "proxmox storage remove local --yes"
    Then o command recusa: é o armazenamento do sistema do nó

  Scenario: desligar o que está em uso
    Given máquinas ligadas têm disco em "local-lvm"
    When o operador roda "proxmox storage set local-lvm --disable --yes"
    Then o command recusa e indica "--force", com o aviso do que para de funcionar

  Scenario: tirar um conteúdo em uso
    Given "nas" guarda backups
    When o operador tira "backup" dos conteúdos
    Then o plano avisa que os backups deixam de aparecer`],
  ["Valores recusados antes de enviar", "US-002, FR-002, NFR-001", "wr", `Feature: Validação dos armazenamentos

  Scenario Outline: valor recusado
    When o operador roda "proxmox storage create <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                              | motivo                                          |
      | 1nas --type nfs --server 10.0.0.5 --export /a       | o nome começa por letra                         |
      | local --type dir --path /mnt/x                      | o armazenamento já existe                       |
      | x --type fita                                       | o tipo é inválido, com os aceitos               |
      | x --type nfs --server 10.0.0.5                      | falta a exportação                              |
      | x --type dir --path dados                           | o caminho precisa ser absoluto                  |
      | x --type dir --path /mnt/x --content fotos          | o conteúdo é inválido, com os aceitos           |
      | x --type lvm --vgname vg1 --content backup          | o tipo não aceita esse conteúdo                 |
      | x --type dir --path /mnt/x --nodes pve9             | o nó não existe                                 |
      | x --type nfs --server 10.0.0.5 --export /a --share b | a opção não vale para o tipo                   |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Armazenamentos pela API do serviço", "US-003, FR-003", "api", `Feature: Armazenamentos pela API

  Scenario: lista
    When o cliente lê GET /api/v1/proxmox/casa/storages
    Then a resposta traz os armazenamentos com tipo, conteúdos, nós, estado e uso

  Scenario: detalhe
    When o cliente lê GET /api/v1/proxmox/casa/storages/nas
    Then a resposta traz os campos do tipo e quem usa

  Scenario: sem segredo
    Then nenhuma resposta traz senha nem chave; só os campos que dizem se há

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de armazenamento pela API", "US-003, FR-003, NFR-002", "api", `Feature: Mudar armazenamentos pela API

  Scenario Outline: operação aceita
    When o cliente envia a operação "<command>"
    Then ela entra na fila como as outras do Proxmox

    Examples:
      | command                 |
      | proxmox storage create  |
      | proxmox storage set     |
      | proxmox storage remove  |

  Scenario: segredo fora da rota de operações
    When o cliente envia "password" numa operação
    Then a resposta é 400 e o valor não é repetido

  Scenario: criar com segredo
    When o cliente envia POST /api/v1/proxmox/casa/storages com os campos e a senha
    Then o armazenamento é criado, e a senha não entra no histórico de operações nem no registro

  Scenario: trocar o segredo
    When o cliente envia PUT /api/v1/proxmox/casa/storages/pbs/secret com a senha nova
    Then a senha é trocada, com a mesma regra`],
  ["API: erros e limites", "US-003, FR-003, NFR-001", "api", `Feature: Erros dos armazenamentos pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código                |
      | a leitura sem sessão                          | 401    | session_required      |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found  |
      | o detalhe de um armazenamento inexistente     | 404    | not_found             |
      | a leitura com tipo inválido                   | 400    | invalid_argument      |
      | uma operação com opção que o command não tem  | 400    | unknown_option        |
      | a criação com um nome que já existe           | 409    | conflict              |

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha

  Scenario: valor vazio
    Then "--nodes", "--mount-options", "--namespace" e "--comment" aceitam valor vazio, que tira o campo`],
  ["Tools de armazenamento no MCP", "US-003, FR-004, NFR-004", "mcp", `Feature: Armazenamentos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_storage_config" e "proxmox_storage_action" aparecem e o total é 87

  Scenario: lista
    When o cliente chama "proxmox_storage_config"
    Then o resultado traz os armazenamentos com tipo, conteúdos, nós, estado e uso

  Scenario: detalhe
    When o cliente chama "proxmox_storage_config" com o nome "nas"
    Then o resultado traz os campos do tipo e quem usa

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações sem segredo", "US-003, FR-004, NFR-002", "mcp", `Feature: Mudar armazenamentos pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_storage_action" com a ação "create" e o tipo "nfs"
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o armazenamento é criado

  Scenario: tipo com segredo
    When o cliente pede criar um armazenamento "pbs" ou "cifs"
    Then a tool recusa: a senha não passa pelo agente, e indica a CLI, a TUI ou a web

  Scenario: esquema
    Then o esquema não tem campo de senha nem de chave, e uma chamada com um deles é recusada sem repetir o valor`],
  ["MCP: edições, paridade e recusas", "US-003, FR-004, NFR-001, NFR-004", "mcp", `Feature: Limites dos armazenamentos no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os cinco commands nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_storage_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                              | motivo                                  |
      | a ação "create" sem tipo                | falta o tipo                            |
      | a ação "remove" com conteúdo            | a opção não vale para a ação            |
      | dry_run falso sem confirm               | falta a confirmação                     |`],
  ["Web: lista e detalhe dos armazenamentos", "US-003, FR-005", "web", `Feature: Seção Armazenamento na página do Proxmox

  Scenario: tabela
    When o operador abre /proxmox
    Then a seção Armazenamento mostra os armazenamentos com ID, tipo, conteúdos, nós, estado e uso

  Scenario: detalhe
    When o operador abre um armazenamento
    Then o detalhe mostra os campos do tipo, o uso por nó, quem usa e as ações que valem

  Scenario: sem segredo
    Then o detalhe diz "senha definida" ou "sem senha" e nunca mostra o valor`],
  ["Web: criar, alterar e remover", "US-003, FR-005, NFR-002", "web", `Feature: Mudar armazenamentos pela web

  Scenario: criar sem segredo
    When o operador escolhe Novo armazenamento, o tipo NFS e preenche os campos
    Then o plano aparece e, ao confirmar, a criação vai pela rota própria dos armazenamentos

  Scenario: criar com segredo
    When o operador escolhe o tipo Proxmox Backup Server e digita a senha
    Then o envio vai para a rota própria dos armazenamentos, não para a rota de operações
    And o campo da senha é limpo depois do envio

  Scenario: alterar
    When o operador muda os conteúdos de um armazenamento
    Then a operação leva só o campo que mudou

  Scenario: remover
    Then o plano diz que só a definição sai e que os dados ficam`],
  ["Web: estados e proteções", "US-003, FR-005, NFR-001, NFR-003", "web", `Feature: Estados da seção Armazenamento

  Scenario: armazenamento do sistema
    Then Remover aparece desligado em "local", com o motivo

  Scenario: em uso
    When o operador tenta remover um armazenamento com discos de máquinas
    Then a tela mostra a recusa com as máquinas

  Scenario: campos por tipo
    Then o formulário mostra só os campos do tipo escolhido

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e nó offline`],
  ["TUI: armazenamentos", "US-003, FR-006", "tui", `Feature: Armazenamentos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos armazenamentos
    Then a tela lista os armazenamentos com tipo, conteúdos, estado e um medidor de uso

  Scenario: detalhe
    When o operador seleciona um armazenamento
    Then o painel mostra os campos do tipo, o uso por nó e as ações que valem

  Scenario: sem segredo
    Then o painel diz só se há senha`],
  ["TUI: mudar armazenamentos", "US-003, FR-006, NFR-002", "tui", `Feature: Mudar armazenamentos pela TUI

  Scenario: criar
    When o operador escolhe criar, o tipo e preenche os campos
    Then a TUI mostra o plano, pede confirmação, mostra o progresso e o resultado

  Scenario: senha
    When o tipo pede senha
    Then o campo esconde o que é digitado, e a senha vai ao command pela entrada, nunca por argumento

  Scenario: alterar e remover
    Then as duas ações seguem o mesmo fluxo, com o valor atual e o novo no plano

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido, menos a senha`],
  ["TUI: teclas, estados e paridade", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas dos armazenamentos na TUI

  Scenario: barra e ajuda
    Then a tecla dos armazenamentos aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os cinco commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o armazenamento do sistema não é oferecido, e remover um em uso mostra a recusa

  Scenario: quadros de referência
    Then a tela dos armazenamentos, o formulário e o plano de remover têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
