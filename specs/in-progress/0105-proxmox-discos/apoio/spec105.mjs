// Gera a spec 0105 do SetupVibe (Proxmox: discos do nó, SMART e pools de armazenamento) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-disks.test.ts",
  wr: "shared/tests/proxmox-disks-write.test.ts",
  api: "shared/tests/proxmox-disks-api.test.ts",
  mcp: "shared/tests/proxmox-disks-mcp.test.ts",
  web: "web/tests/modules/proxmox-disks.test.tsx",
  tui: "shared/tests/tui-proxmox-disks.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar os discos de cada nó", "US-001, FR-001", "st", `Feature: Discos do nó

  Scenario: lista
    Given o nó "pve1" com os discos "/dev/sda", "/dev/sdb" e "/dev/nvme0n1"
    When o operador roda "proxmox disk list --json"
    Then a saída traz, por disco, o nó, o caminho, o modelo, o número de série, o tamanho, o tipo, o uso, se tem GPT, a saúde e o desgaste

  Scenario: filtro
    When o operador roda "proxmox disk list --node pve1 --unused"
    Then só os discos desse nó sem uso aparecem

  Scenario: disco do sistema
    Then o disco que guarda o sistema do nó vem marcado como do sistema, e os outros com o uso que o Proxmox informa`],
  ["Ler a saúde de um disco", "US-001, FR-001", "st", `Feature: SMART

  Scenario: detalhe
    When o operador roda "proxmox disk show /dev/sda --node pve1 --json"
    Then a saída traz os dados do disco, as partições e o SMART: a saúde, o tipo e os atributos

  Scenario: NVMe
    Given um disco NVMe
    Then o SMART vem como texto, e a saída o entrega como o Proxmox devolveu

  Scenario: disco sem SMART
    Then a saída diz que o disco não informa a saúde, sem falhar`],
  ["Listar os pools de armazenamento do nó", "US-001, FR-001", "st", `Feature: Pools

  Scenario: lista
    When o operador roda "proxmox disk pool list --json"
    Then a saída traz, por nó, os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios, com o tipo, o nome, o tamanho, o livre e os discos de cada um

  Scenario: um tipo
    When o operador roda "proxmox disk pool list --kind zfs --node pve1"
    Then só os pools ZFS desse nó aparecem, com a saúde

  Scenario: detalhe de um pool ZFS
    When o operador roda "proxmox disk pool show tank --kind zfs --node pve1"
    Then a saída traz o estado, a árvore de discos com os erros e a última verificação

  Scenario: armazenamento ligado
    Then cada pool diz se há um armazenamento do Proxmox registrado sobre ele e qual`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                        | motivo                                  |
      | proxmox disk show /dev/sdz --node pve1         | o disco não existe, com os que existem  |
      | proxmox disk show sda --node pve1              | o caminho precisa começar por /dev/     |
      | proxmox disk pool list --kind raid             | o tipo é inválido                       |
      | proxmox disk pool show nada --kind zfs         | o pool não existe                       |
      | proxmox disk list --node nada                  | o nó não existe                         |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a lista traz os discos dos outros nós e avisa do nó que não respondeu`],
  ["Inicializar um disco vazio", "US-002, FR-002, NFR-002, NFR-003", "wr", `Feature: GPT

  Scenario: plano
    When o operador roda "proxmox disk init /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o disco, o modelo, o número de série, o tamanho e que ele está sem uso, e nada é enviado

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/initgpt com disk "/dev/sdb"
    And o command acompanha a tarefa do Proxmox até o fim

  Scenario: disco que já tem GPT
    Then o command recusa e diz que o disco já está inicializado

  Scenario: disco em uso
    Then o command recusa com o uso do disco e não envia nada`],
  ["Limpar um disco que já foi usado", "US-002, FR-002, NFR-002, NFR-003", "wr", `Feature: Limpar disco

  Scenario: plano
    When o operador roda "proxmox disk wipe /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o disco, o número de série, o tamanho, as partições e o que há nelas, e avisa que os dados se perdem

  Scenario: execução pela conexão local
    Given uma conexão local
    When o operador confirma com "--confirm /dev/sdb"
    Then a requisição é PUT /nodes/pve1/disks/wipedisk com disk "/dev/sdb"

  Scenario: por token de API
    Then o plano sai, com o aviso de que a limpeza não parte dali, e a execução é recusada antes de qualquer requisição, com o comando do nó

  Scenario: sem o nome digitado
    When o operador passa só "--yes"
    Then o command recusa e pede "--confirm /dev/sdb"

  Scenario: disco do sistema
    Then o disco que guarda o sistema do nó nunca é limpo, com nenhuma opção

  Scenario: disco de um pool em uso
    Then o disco que pertence a um pool, a um grupo de volumes ou está montado é recusado com o dono, e o caminho é remover o pool antes`],
  ["Criar um grupo LVM ou um pool LVM-thin", "US-002, FR-003, NFR-002", "wr", `Feature: LVM

  Scenario: plano
    When o operador roda "proxmox disk pool create dados --kind lvm --device /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o tipo, o nome, o disco com o número de série e o tamanho, e se o armazenamento será registrado

  Scenario: execução de LVM
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/lvm com name "dados", device "/dev/sdb" e add_storage 1

  Scenario: LVM-thin
    When o operador roda o command com "--kind lvmthin"
    Then a requisição é POST /nodes/pve1/disks/lvmthin

  Scenario: sem registrar o armazenamento
    When o operador passa "--no-storage"
    Then add_storage vai 0`],
  ["Criar um pool ZFS", "US-002, FR-003", "wr", `Feature: ZFS

  Scenario: plano
    When o operador roda "proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --node pve1 --dry-run"
    Then o plano mostra o nível, os discos, a capacidade útil estimada, a compressão e o ashift

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/zfs com name "tank", devices "/dev/sdb,/dev/sdc", raidlevel "mirror", ashift 12, compression "on" e add_storage 1

  Scenario Outline: quantidade de discos por nível
    When o operador pede o nível <nível> com <discos> discos
    Then o command <resultado>

    Examples:
      | nível  | discos | resultado                         |
      | single | 1      | aceita                            |
      | mirror | 1      | recusa: pede pelo menos 2         |
      | raid10 | 3      | recusa: pede 4 ou mais, em pares  |
      | raidz  | 2      | recusa: pede pelo menos 3         |
      | raidz2 | 3      | recusa: pede pelo menos 4         |
      | raidz3 | 4      | recusa: pede pelo menos 5         |
      | single | 2      | recusa: pede o nível              |

  Scenario: discos de tamanhos diferentes
    Then o plano avisa que a capacidade segue o menor disco`],
  ["Criar um diretório", "US-002, FR-003", "wr", `Feature: Diretório

  Scenario: plano
    When o operador roda "proxmox disk pool create backups --kind directory --device /dev/sdd --filesystem ext4 --node pve1 --dry-run"
    Then o plano mostra o disco, o sistema de arquivos e o ponto de montagem "/mnt/pve/backups"

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/directory com name "backups", device "/dev/sdd", filesystem "ext4" e add_storage 1

  Scenario: xfs
    When o operador passa "--filesystem xfs"
    Then o sistema de arquivos vai como "xfs"

  Scenario: padrão
    Then sem "--filesystem" o sistema de arquivos é "ext4"`],
  ["Remover um pool", "US-002, FR-004, NFR-003", "wr", `Feature: Remover pool

  Scenario: plano
    When o operador roda "proxmox disk pool remove dados --kind lvm --node pve1 --dry-run"
    Then o plano mostra o pool, os discos, o armazenamento registrado sobre ele e as máquinas com disco nesse armazenamento

  Scenario: execução
    When o operador confirma com "--confirm-name dados"
    Then a requisição é DELETE /nodes/pve1/disks/lvm/dados

  Scenario: limpar a configuração e os discos
    When o operador passa "--cleanup-config" e "--cleanup-disks"
    Then a requisição leva cleanup-config 1 e cleanup-disks 1, e o plano avisa que os discos ficam vazios

  Scenario: pool com discos de máquinas
    Given o armazenamento sobre o pool guarda o disco da máquina 100
    Then o command recusa com as máquinas, com qualquer opção

  Scenario: LVM-thin
    Then a remoção de um pool LVM-thin leva o grupo de volumes: DELETE /nodes/pve1/disks/lvmthin/dados com volume-group`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003", "wr", `Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox disk <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                                         | motivo                                    |
      | init /dev/sdz --node pve1                                      | o disco não existe                        |
      | init /dev/sda1 --node pve1                                     | é uma partição, não um disco              |
      | pool create dados --kind lvm --node pve1                       | falta o disco                             |
      | pool create dados --kind lvm --device /dev/sda --node pve1     | o disco está em uso                       |
      | pool create da/dos --kind lvm --device /dev/sdb --node pve1    | o nome é inválido                         |
      | pool create dados --kind lvm --device /dev/sdb (nome em uso)   | já existe um pool ou armazenamento assim  |
      | pool create t --kind zfs --device /dev/sdb --raid raid5        | o nível é inválido                        |
      | pool create t --kind zfs --device /dev/sdb --device /dev/sdb   | o disco aparece duas vezes                |
      | pool create t --kind zfs --device /dev/sdb --ashift 20         | o ashift vai de 9 a 16                    |
      | pool create b --kind directory --device /dev/sdb --filesystem ntfs | o sistema de arquivos é ext4 ou xfs   |
      | pool create dados --kind lvm --device /dev/sdb --device /dev/sdc | LVM aceita um disco                     |
      | pool remove nada --kind lvm --node pve1                        | o pool não existe                         |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a criação
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Discos e pools pela API do serviço", "US-003, FR-005", "api", `Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | disks             |
      | disks/detail      |
      | disk-pools        |
      | disk-pools/detail |

  Scenario: filtros
    Then "node", "unused" e "kind" valem na consulta como nas opções do command

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de disco pela API", "US-003, FR-005, NFR-003", "api", `Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de inicializar disco, limpar disco, criar pool e remover pool
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada muda

  Scenario: limpar sem o nome
    When o cliente envia "proxmox disk wipe" sem "confirm"
    Then a operação termina recusada, com o motivo

  Scenario: disco do sistema
    Then a operação de limpar o disco do sistema termina recusada, com qualquer campo`],
  ["API: erros", "US-003, FR-005, NFR-001", "api", `Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | o detalhe de um disco inexistente        | 404    | not_found             |
      | o detalhe sem o disco                    | 400    | invalid_argument      |
      | um tipo de pool inválido                 | 400    | invalid_argument      |

  Scenario: token sem permissão
    Then a leitura responde 403 com o privilégio que falta

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools de discos no MCP", "US-003, FR-006, NFR-004", "mcp", `Feature: Discos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_disks" e "proxmox_disks_action" aparecem e o total é 97

  Scenario: leitura
    When o cliente chama "proxmox_disks" com o recurso "disks"
    Then o resultado traz os discos como o command

  Scenario: os outros recursos
    Then "disk", "pools" e "pool" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: inicializar e criar, com plano por padrão", "US-003, FR-006, NFR-003", "mcp", `Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_disks_action" para criar um pool
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o pool é criado

  Scenario: inicializar
    Then a ação "init" de um disco vazio segue a mesma regra

  Scenario: disco em uso
    Then a tool recusa um disco em uso com o motivo, sem enviar nada`],
  ["MCP: o que não existe, edições e paridade", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites no MCP

  Scenario: sem ação destrutiva
    Then o MCP não limpa disco, não remove pool e não tem "cleanup_disks": o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox disk" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_disks_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                    |
      | um recurso sem ação            | falta a ação              |
      | dry_run falso sem confirm      | falta a confirmação       |
      | a ação "wipe"                  | a ação não existe no MCP  |`],
  ["Web: discos e pools na página do Proxmox", "US-003, FR-007", "web", `Feature: Discos na página do Proxmox

  Scenario: lista de discos
    When o operador abre /proxmox
    Then a seção Discos mostra a tabela com a coluna ID (o caminho do disco), o nó, o modelo, o tamanho, o tipo, o uso, a saúde e o desgaste

  Scenario: detalhe
    When o operador abre um disco
    Then o painel mostra os dados, as partições e o SMART, com os atributos em tabela

  Scenario: pools
    Then a seção mostra os pools por tipo, com o tamanho, o livre em medidor, os discos e o armazenamento ligado

  Scenario: disco do sistema
    Then o disco do sistema vem marcado e sem as ações de inicializar e de limpar`],
  ["Web: inicializar, criar pool, limpar e remover", "US-003, FR-004, FR-007, NFR-002, NFR-003", "web", `Feature: Mudar pela web

  Scenario: criar pool
    When o operador escolhe o tipo, o nome e os discos
    Then só os discos sem uso aparecem, cada um com o modelo, o número de série e o tamanho, o plano mostra o que será feito e a operação "proxmox disk pool create" é enviada

  Scenario: ZFS
    Then o formulário mostra o nível, a compressão e o ashift, e o nível só aceita a quantidade certa de discos

  Scenario: inicializar
    Then a ação Inicializar de um disco vazio mostra o plano e envia "proxmox disk init"

  Scenario: limpar
    Then Limpar pede o caminho do disco digitado antes de enviar "proxmox disk wipe" com "confirm"

  Scenario: remover pool
    Then Remover pede o nome digitado e mostra as máquinas com disco no armazenamento`],
  ["Web: estados e proteções", "US-003, FR-007, NFR-001, NFR-003", "web", `Feature: Estados

  Scenario: pool com discos de máquinas
    Then o plano recusado mostra as máquinas, e não há como seguir

  Scenario: disco em uso
    Then as ações de inicializar e de limpar ficam desligadas com o motivo ligado ao controle

  Scenario: sem disco livre
    Then Criar pool mostra o estado sem disco livre, com o que fazer

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline, disco sem SMART, plano, plano recusado, executando, erro do Proxmox e resultado`],
  ["TUI: discos e pools", "US-003, FR-008", "tui", `Feature: Discos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos discos
    Then a tela mostra os discos com nó, modelo, tamanho, tipo, uso, saúde e desgaste, e os pools com o livre em medidor

  Scenario: detalhe
    Then o painel do disco selecionado mostra as partições e o SMART

  Scenario: disco do sistema
    Then o disco do sistema vem marcado, com símbolo, cor e palavra`],
  ["TUI: inicializar, criar pool, limpar e remover", "US-003, FR-004, FR-008, NFR-002, NFR-003", "tui", `Feature: Mudar pela TUI

  Scenario: criar pool
    When o operador escolhe o tipo, o nome e os discos sem uso
    Then o plano mostra cada disco com o modelo, o número de série e o tamanho, e a ação segue confirmação, progresso e resultado

  Scenario: limpar
    Then limpar pede o caminho do disco digitado, e o disco do sistema não tem a ação

  Scenario: remover pool
    Then remover pede o nome digitado e mostra as máquinas com disco no armazenamento

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-008, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a tela trata carregando, vazio, erro de leitura, permissão negada com a dica do privilégio e nó offline

  Scenario: quadros de referência
    Then a lista de discos, o detalhe com SMART, os pools e o formulário de pool ZFS têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox disk list` e `show` e `proxmox disk pool list` e `show` devem ler os discos de cada nó com o uso, a saúde e o desgaste, o SMART e as partições de um disco, e os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios com o tamanho, o livre, os discos e o armazenamento ligado.",
  "FR-002": "`proxmox disk init` e `proxmox disk wipe` devem inicializar um disco vazio com GPT e limpar um disco que já foi usado, com plano, a recusa de disco em uso e de disco do sistema, e o caminho digitado para limpar.",
  "FR-003": "`proxmox disk pool create` deve criar um grupo LVM, um pool LVM-thin, um pool ZFS (com nível, compressão e ashift) ou um diretório (ext4 ou xfs) sobre discos sem uso, registrando o armazenamento por padrão, com a validação da quantidade de discos por nível.",
  "FR-004": "`proxmox disk pool remove` deve remover um pool com o nome digitado, opcionalmente tirando o armazenamento registrado e limpando os discos, e recusar quando o armazenamento guarda disco de alguma máquina.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{disks,disks/detail,disk-pools,disk-pools/detail}`, aceitar as quatro escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_disks` (leitura) e `proxmox_disks_action` (inicializar disco e criar pool, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem limpar disco nem remover pool.",
  "FR-007": "A web deve mostrar a seção Discos na página do Proxmox, com a lista de discos, o detalhe com SMART, os pools, e as ações de inicializar, criar pool, limpar e remover.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela dos discos e dos pools, com o detalhe e as mesmas ações, cada uma com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o disco, o pool, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "todo plano e toda confirmação que toca um disco mostra o caminho, o modelo, o número de série e o tamanho, para o operador não errar de disco; o caminho sozinho nunca basta.",
  "NFR-003": "nenhuma ação toca num disco em uso nem no disco do sistema; limpar um disco e remover um pool pedem o nome digitado, que o MCP não tem; um pool cujo armazenamento guarda disco de máquina nunca é removido.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox disk` nas quatro edições e nas quatro superfícies.",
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
  [24, "US-001", "Implementar a leitura dos discos de cada nó com o uso, a saúde e a marca de disco do sistema, do SMART e das partições, e dos pools LVM, LVM-thin, ZFS e diretório com o armazenamento ligado em `shared/proxmox/disks.ts`", ["FR-001", "NFR-001"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução de inicializar e limpar disco e de criar e remover pool, com a validação por tipo e por nível, a identificação do disco no plano e as proteções de disco em uso, de disco do sistema e de pool com disco de máquina, em `shared/proxmox/disks.ts`", ["FR-002", "FR-003", "FR-004", "NFR-001", "NFR-002", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands de `proxmox disk` (`list`, `show`, `init`, `wipe`) e de `proxmox disk pool` (`list`, `show`, `create`, `remove`) em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura de discos e de pools em `shared/service/api/routes/proxmox.ts`, aceitar as quatro escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_disks` e `proxmox_disks_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-006", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem dos discos em `DataGrid` em largura total com a coluna ID, a linha como link que abre o painel de detalhe do disco com o SMART, e os pools por tipo com medidor, em `web/src/modules/proxmox/DiskSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar o formulário de criar pool (LVM, LVM-thin, ZFS e diretório) e a ação de inicializar disco em `web/src/modules/proxmox/DiskPoolDialog.tsx` e `DiskInitDialog.tsx`, com story", ["FR-007", "NFR-001", "NFR-002", "NFR-003"], FILES.web, 1],
  [31, "US-003", "Implementar as ações de apagar, que removem um pool e limpam um disco com o nome digitado, em `web/src/modules/proxmox/DiskPoolRemoveDialog.tsx` e `DiskWipeDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/disks-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-007", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela dos discos e dos pools na TUI em `shared/tui/proxmox-disks.ts`, com o detalhe, os formulários e as confirmações digitadas, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-003, FR-005, FR-006 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T034 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-004")}, US-003, NFR-004 — Depends: T033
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0104") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 8 | Estimativa inicial: leitura dos discos e do SMART, inicializar e limpar disco, e criar e remover pools LVM, LVM-thin, ZFS e diretório, com proteções fortes contra perda de dados, nas cinco superfícies, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
