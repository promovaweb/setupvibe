# Especificação integrada: Proxmox VE: armazenamentos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0100 |
| Slug | 0100-proxmox-armazenamentos |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0099 com a definição dos armazenamentos: um módulo de lógica novo com leitura e escrita por tipo, cinco commands, quatro rotas, duas tools no MCP, três componentes na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Dois tipos pedem senha, que não pode passar por argumento, operação nem agente. Sem tabela nova. |
| ClickUp Task | 17tr6jhmq21 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Armazenamento da página do Proxmox, na web, e a tela dos armazenamentos na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0099 deixaram o SetupVibe 2 criar e manter máquinas, discos,
imagens, backups e redes do Proxmox, sempre sobre armazenamentos que já
existem. Para ligar um NAS por NFS, um compartilhamento CIFS ou um Proxmox
Backup Server, o operador ainda abre a interface do Proxmox. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim; os manuais da spec 0099 listam "criar armazenamentos"
entre o que falta.

#### Resultado desejado

O operador vê os armazenamentos definidos, com os campos de cada tipo e o
uso, cria, altera e remove a definição, pela CLI, pela API, pelo MCP, pela
web e pela TUI. A senha de um armazenamento nunca passa por argumento, por
operação nem por agente, e remover uma definição não apaga dado.

#### Métricas de sucesso

- Um NAS por NFS vira destino de backup sem abrir a interface do Proxmox.
- Um Proxmox Backup Server é ligado com a senha lida da entrada padrão.
- Nenhuma leitura, plano, resultado ou registro traz valor de segredo.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0099 em 26/12/2026:
  `proxmox storage` (tool `proxmox_storage`) já lista o armazenamento de
  cada nó com tipo, conteúdo, uso e estado, a partir do estado dos nós;
  `shared/proxmox/backups.ts`, `images.ts` e `provision.ts` leem o conteúdo
  de um armazenamento. Nenhum module lê nem grava a definição em `/storage`.
- O segredo de uma conexão do Proxmox já entra por `--token-stdin` ou
  `--token-env` na CLI, por rota própria na API e por campo escondido na
  TUI, e a tool `proxmox_connection_add` não o recebe. A senha de um
  armazenamento segue o mesmo desenho.

#### Fontes e contexto consultados

- `specs/completed/0099-proxmox-redes-do-no/spec.md` e os relatórios dos
  cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts` (`secretFrom`),
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /storage` (com `type`),
  `POST /storage` (cria), `GET`, `PUT` e `DELETE` `/storage/{storage}`, e
  `GET /nodes/{node}/storage` com o estado e o uso por nó. Campos: `type`
  (`dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` e outros),
  `content`, `nodes`, `disable`, `shared`, `path`, `server`, `export`,
  `options`, `share`, `username`, `password`, `domain`, `smbversion`,
  `datastore`, `namespace`, `fingerprint`, `encryption-key`, `vgname`,
  `thinpool`, `pool`, `prune-backups`, `digest` e `delete`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS
  ficam nesta spec, sempre sobre o que já existe no nó. Os outros tipos
  (Ceph, iSCSI, GlusterFS, BTRFS e os demais) aparecem só na leitura
  (DEC-001).
- Segredo: a senha entra pela entrada padrão ou por variável de ambiente na
  CLI, por rota própria na API e na web, por campo escondido na TUI, e não
  entra pelo MCP (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura dos armazenamentos definidos, dos campos de cada tipo, do uso por
  nó e de quem usa cada um.
- Criar, alterar e remover a definição de armazenamento dos sete tipos.
- Trocar a senha de um armazenamento CIFS ou Proxmox Backup Server.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Formatar disco, criar grupo de volumes, thin pool, pool ZFS ou pasta no
  nó.
- Criar, alterar ou remover armazenamento de Ceph, iSCSI, GlusterFS, BTRFS
  e os demais tipos.
- Gerar, enviar ou guardar a chave de criptografia do Proxmox Backup
  Server.
- Administrar o Proxmox Backup Server (datastores, usuários, verificação).
- Apagar o conteúdo de um armazenamento removido.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o
  segredo, que o MCP não recebe (PR-004).
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver os armazenamentos definidos (P1)

Como operador, quero ver os armazenamentos definidos no Proxmox, com os
campos de cada tipo, o uso e quem usa cada um, para saber o que existe antes
de mexer.

**Por que P1**: toda mudança parte da leitura, e a leitura mostra o que está
em uso.
**Teste independente**: `storage show nas --json` devolver o servidor, a
exportação, os conteúdos e o uso por nó, sem valor de segredo.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Ligar e desligar armazenamentos com segurança (P1)

Como operador, quero criar, alterar e remover a definição de um
armazenamento, para ligar um NAS ou um servidor de backup sem abrir a
interface do Proxmox e sem expor a senha.

**Por que P1**: é a ação que a spec entrega, e o segredo aqui dá acesso aos
backups.
**Teste independente**: `storage create` com `--password-stdin` enviar a
senha ao Proxmox sem que ela apareça no plano nem no resultado.
**Requisitos**: FR-002, NFR-001, NFR-002, NFR-003

#### US-003 — Ter os armazenamentos em todas as superfícies (P1)

Como operador, quero os armazenamentos na API, no MCP, na web e na TUI,
para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_storage_config` e
`proxmox_storage_action` aparecem no MCP, a tabela na seção Armazenamento
da web e a tela dos armazenamentos na TUI.
**Requisitos**: FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar os armazenamentos definidos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Armazenamentos do Proxmox

  Scenario: lista
    Given a conexão "casa" com os armazenamentos "local", "local-lvm", "nas" e "pbs"
    When o operador roda "proxmox storage list --json"
    Then a saída traz cada armazenamento com tipo, conteúdos aceitos, nós em que vale, se é compartilhado e se está ligado
    And, por nó, o estado, o total, o usado e o livre

  Scenario: filtros
    When o operador roda "proxmox storage list --type nfs --content backup"
    Then a saída traz só os armazenamentos desse tipo que aceitam esse conteúdo

  Scenario: desligado ou inacessível
    Then um armazenamento desligado aparece como desligado, e um que não responde num nó aparece como inativo nesse nó
```

#### AC-002 — Detalhe de um armazenamento

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Detalhe do armazenamento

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
    Then o detalhe lista quantos discos de máquinas, imagens e backups estão no armazenamento, por nó
```

#### AC-003 — O segredo nunca aparece na leitura

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Leitura sem segredo

  Scenario: campos de segredo
    Given o armazenamento "pbs" tem senha e chave de criptografia gravadas
    When o operador lê o detalhe
    Then a saída diz só que há senha e que há chave de criptografia
    And nenhum valor de segredo aparece, em texto ou em JSON

  Scenario: CIFS
    Then o detalhe de um armazenamento CIFS traz o usuário e diz só que há senha

  Scenario: erro do Proxmox que cita um segredo
    Then a mensagem sai com o valor mascarado
```

#### AC-004 — Leitura que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: Erros de leitura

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
    Then a lista sai com os nós online e diz quais estão offline
```

#### AC-005 — Criar armazenamento de pasta e NFS

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Criar armazenamento sem segredo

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
    Then sem "--content" vale o conteúdo padrão do tipo, e o plano diz qual é
```

#### AC-006 — Criar armazenamento com segredo

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-006
Feature: Criar CIFS e Proxmox Backup Server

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
    Then o command recusa e diz as duas formas de informar
```

#### AC-007 — Criar sobre o que já existe no nó

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-007
Feature: Armazenamento sobre LVM e ZFS que já existem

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
    Then o plano diz que o grupo de volumes ou o pool precisa existir no nó, e nada é formatado
```

#### AC-008 — Alterar um armazenamento

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-008
Feature: Alterar armazenamento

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
    Then o command diz que nada mudou e não envia requisição
```

#### AC-009 — Remover um armazenamento

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-009
Feature: Remover a definição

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
    Then o plano avisa que o agendamento fica sem destino
```

#### AC-010 — Trocar o segredo e proteger o que é do sistema

**Cobre**: US-002, FR-002, NFR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-002 @NFR-003 @AC-010
Feature: Segredo e armazenamentos do sistema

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
    Then o plano avisa que os backups deixam de aparecer
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-011
Feature: Validação dos armazenamentos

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
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Armazenamentos pela API do serviço

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-012
Feature: Armazenamentos pela API

  Scenario: lista
    When o cliente lê GET /api/v1/proxmox/casa/storages
    Then a resposta traz os armazenamentos com tipo, conteúdos, nós, estado e uso

  Scenario: detalhe
    When o cliente lê GET /api/v1/proxmox/casa/storages/nas
    Then a resposta traz os campos do tipo e quem usa

  Scenario: sem segredo
    Then nenhuma resposta traz senha nem chave; só os campos que dizem se há

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de armazenamento pela API

**Cobre**: US-003, FR-003, NFR-002

```gherkin
@US-003 @FR-003 @NFR-002 @AC-013
Feature: Mudar armazenamentos pela API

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
    Then a senha é trocada, com a mesma regra
```

#### AC-014 — API: erros e limites

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-014
Feature: Erros dos armazenamentos pela API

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
    Then "--nodes", "--mount-options", "--namespace" e "--comment" aceitam valor vazio, que tira o campo
```

#### AC-015 — Tools de armazenamento no MCP

**Cobre**: US-003, FR-004, NFR-004

```gherkin
@US-003 @FR-004 @NFR-004 @AC-015
Feature: Armazenamentos pelo MCP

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
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações sem segredo

**Cobre**: US-003, FR-004, NFR-002

```gherkin
@US-003 @FR-004 @NFR-002 @AC-016
Feature: Mudar armazenamentos pelo MCP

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
    Then o esquema não tem campo de senha nem de chave, e uma chamada com um deles é recusada sem repetir o valor
```

#### AC-017 — MCP: edições, paridade e recusas

**Cobre**: US-003, FR-004, NFR-001, NFR-004

```gherkin
@US-003 @FR-004 @NFR-001 @NFR-004 @AC-017
Feature: Limites dos armazenamentos no MCP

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
      | dry_run falso sem confirm               | falta a confirmação                     |
```

#### AC-018 — Web: lista e detalhe dos armazenamentos

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-018
Feature: Seção Armazenamento na página do Proxmox

  Scenario: tabela
    When o operador abre /proxmox
    Then a seção Armazenamento mostra os armazenamentos com ID, tipo, conteúdos, nós, estado e uso

  Scenario: detalhe
    When o operador abre um armazenamento
    Then o detalhe mostra os campos do tipo, o uso por nó, quem usa e as ações que valem

  Scenario: sem segredo
    Then o detalhe diz "senha definida" ou "sem senha" e nunca mostra o valor
```

#### AC-019 — Web: criar, alterar e remover

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-019
Feature: Mudar armazenamentos pela web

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
    Then o plano diz que só a definição sai e que os dados ficam
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @AC-020
Feature: Estados da seção Armazenamento

  Scenario: armazenamento do sistema
    Then Remover aparece desligado em "local", com o motivo

  Scenario: em uso
    When o operador tenta remover um armazenamento com discos de máquinas
    Then a tela mostra a recusa com as máquinas

  Scenario: campos por tipo
    Then o formulário mostra só os campos do tipo escolhido

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e nó offline
```

#### AC-021 — TUI: armazenamentos

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-021
Feature: Armazenamentos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos armazenamentos
    Then a tela lista os armazenamentos com tipo, conteúdos, estado e um medidor de uso

  Scenario: detalhe
    When o operador seleciona um armazenamento
    Then o painel mostra os campos do tipo, o uso por nó e as ações que valem

  Scenario: sem segredo
    Then o painel diz só se há senha
```

#### AC-022 — TUI: mudar armazenamentos

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-022
Feature: Mudar armazenamentos pela TUI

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
    Then a TUI mostra a causa e mantém o formulário preenchido, menos a senha
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-023
Feature: Teclas dos armazenamentos na TUI

  Scenario: barra e ajuda
    Then a tecla dos armazenamentos aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os cinco commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o armazenamento do sistema não é oferecido, e remover um em uso mostra a recusa

  Scenario: quadros de referência
    Then a tela dos armazenamentos, o formulário e o plano de remover têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox storage list` e `proxmox storage show <armazenamento>` devem ler os armazenamentos definidos no Proxmox: tipo, conteúdos aceitos, nós em que vale, se é compartilhado, se está ligado, os campos do tipo, o estado e o uso por nó, e quantos discos, imagens e backups cada um guarda, dizendo só se há senha ou chave, sem mostrar o valor.
- **FR-002**: `proxmox storage create`, `proxmox storage set <armazenamento>` e `proxmox storage remove <armazenamento>` devem criar, alterar e remover a definição de armazenamento de pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS, com validação antes do envio, plano com valor atual e novo, a senha lida só de `--password-stdin` ou `--password-env`, e a recusa de remover o armazenamento do sistema ou um que guarda discos de máquinas.
- **FR-003**: A API do serviço deve ler os armazenamentos em `GET /api/v1/proxmox/:connection/storages` e um em `GET /api/v1/proxmox/:connection/storages/:storage`, aceitar os três commands de escrita em `POST /api/v1/operations` sem campo de segredo, criar armazenamento com senha em `POST /api/v1/proxmox/:connection/storages`, trocar a senha em `PUT /api/v1/proxmox/:connection/storages/:storage/secret` e descrever tudo no OpenAPI.
- **FR-004**: O MCP deve registrar `proxmox_storage_config` (leitura) e `proxmox_storage_action` (criar, alterar e remover, com plano por padrão e confirmação, sem campo de segredo), por stdio e HTTP, nas quatro edições com Proxmox.
- **FR-005**: A web deve mostrar na seção Armazenamento da página do Proxmox a tabela dos armazenamentos, o detalhe, os formulários de criar e alterar por tipo, com o campo de senha quando o tipo pede, e a remoção.
- **FR-006**: A aba Proxmox da TUI deve ter a tela dos armazenamentos, com a lista, o detalhe e as ações de criar, alterar e remover, cada uma com plano, confirmação, progresso e resultado, e o campo de senha escondido.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o armazenamento ou o nó não existe, um valor é inválido, a opção não vale para o tipo ou falta a permissão; o erro do Proxmox chega inteiro.
- **NFR-002**: a senha e a chave de um armazenamento não passam por argumento, por corpo de operação nem pelo contexto de um agente, e não aparecem em plano, resultado, registro, histórico nem leitura; o MCP não cria nem altera a senha.
- **NFR-003**: o armazenamento do sistema do nó não é removido; um armazenamento com discos de máquinas não é removido; desligar um em uso por máquinas ligadas pede `--force`; remover tira só a definição e o plano diz que os dados ficam.
- **NFR-004**: paridade: o teste de paridade cobre os cinco commands nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Senha escrita como valor de opção: recusada sem repetir o valor.
- Armazenamento do sistema do nó (`local`): não é removido nem desligado.
- Armazenamento com discos de máquinas: a remoção é recusada com a lista
  das máquinas; com só imagens ou backups, o plano avisa o que deixa de
  aparecer.
- Armazenamento usado por agendamento de backup: o plano avisa qual
  agendamento fica sem destino.
- Desligar um armazenamento com discos de máquinas ligadas: pede `--force`.
- Grupo de volumes, thin pool, pool ZFS ou pasta que não existe no nó: o
  Proxmox recusa ou o armazenamento fica inativo; a mensagem dele chega
  inteira.
- Servidor NFS, CIFS ou de backup que não responde: o Proxmox recusa a
  criação; a mensagem chega inteira, com segredos mascarados.
- Tipo fora do recorte (Ceph, iSCSI e os demais): aparece na leitura como
  somente leitura.
- Campo que o tipo não permite mudar depois de criado (servidor, caminho,
  exportação): recusado antes do envio, com a orientação de remover e criar.
- Nó offline: o uso daquele nó fica de fora e a leitura diz qual.
- Token sem `Datastore.Allocate` ou `Datastore.Audit`: a ação falha com a
  permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0099 é a base: transporte,
conexões, leitura de nós, guests e do uso dos armazenamentos, agendamentos
de backup e o tratamento do segredo da conexão.

#### Arquitetura e módulos

- `shared/proxmox/storage.ts`: a leitura das definições e do uso, quem usa
  cada armazenamento, e os planos e a execução de criar, alterar e remover,
  com a validação por tipo e o segredo fora de tudo o que é mostrado.
- `shared/commands/proxmox.ts`: os cinco commands novos, sob
  `proxmox storage`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Duas rotas de leitura (`/storages` e `/storages/:storage`), uma de criação
com senha (`POST /storages`) e uma de troca de senha
(`PUT /storages/:storage/secret`). As escritas sem segredo são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `StorageSection`, `StorageDialog` e `StorageRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-storage.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Não se aplica: criar, alterar e remover a definição respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/storage.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-storage}.ts
shared/tests/proxmox-{storage,storage-write,storage-api,storage-mcp}.test.ts
shared/tests/tui-proxmox-storage.test.ts
web/src/modules/proxmox/{StorageSection,StorageDialog,StorageRemoveDialog}.tsx
web/src/modules/proxmox/storage-messages.ts
web/tests/modules/proxmox-storage.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. A definição dos armazenamentos vive no Proxmox, e a
senha fica só nele.

#### Estados e transições

Um armazenamento está ligado ou desligado na definição e, em cada nó, ativo
ou inativo.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e a senha não entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Armazenamento da página do Proxmox, na web, com tabela,
detalhe e formulários, e a tela dos armazenamentos na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, imagens, backups, agendamentos e a seção Armazenamento, com os armazenamentos definidos, o uso por nó e as ações |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos armazenamentos |

#### Fluxo de informação e navegação

`/proxmox` → seção Armazenamento → linha do armazenamento → detalhe →
Editar ou Remover → plano → resultado → leitura nova. Novo armazenamento →
tipo → campos do tipo → plano → resultado. Na TUI: tecla dos armazenamentos
→ lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Armazenamento —
  **Destino**: a seção Armazenamento de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Novo armazenamento: tipo (Pasta, NFS, CIFS, Proxmox Backup Server, LVM,
  LVM thin ou ZFS), nome, e os campos do tipo: caminho na pasta; servidor,
  exportação e opções de montagem no NFS; servidor, compartilhamento,
  usuário, senha, domínio e versão no CIFS; servidor, datastore, usuário,
  senha, namespace e impressão digital no Proxmox Backup Server; grupo de
  volumes no LVM, com o thin pool no LVM thin; pool no ZFS. Em todos:
  conteúdos aceitos, nós em que vale e ligado ou desligado.
- Editar: os campos que o tipo permite mudar, com os valores atuais; a
  senha fica vazia e só é trocada quando preenchida; o botão de enviar
  libera quando algo mudou.
- Remover: ação independente, com o plano que diz que só a definição sai,
  o que deixa de aparecer e quem usa.

#### Composição e disposição

A seção Armazenamento já existe com o uso por nó; ela ganha a tabela das
definições em largura total, com a coluna ID (o nome do armazenamento), e o
botão Novo armazenamento. O detalhe abre num painel na mesma tela, com o
uso por nó em medidores. Em 390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`) e os do módulo Proxmox das specs 0091 a 0099 (`Meta`,
`RadioCards`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, armazenamento desligado, inativo num nó, plano, plano recusado e
resultado. A linha da tabela é link por mouse e teclado, o motivo de uma
ação desligada fica ligado a ela, e o campo de senha tem rótulo, não é
preenchido com o valor atual e é limpo depois do envio.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Armazenamento — Tarefa: T029
- **consultar**: a linha do armazenamento é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação por tipo, aberto pelo botão Novo armazenamento — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão da definição, independente, que confirma a consequência antes de executar — Tarefa: T031

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-003 e FR-004.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0099: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-storage.test.ts` | Passed: `bun test shared/tests/proxmox-storage.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011 | Unidade | `shared/tests/proxmox-storage-write.test.ts` | Passed: `bun test shared/tests/proxmox-storage-write.test.ts` com 35 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-storage-api.test.ts` | Passed: `bun test shared/tests/proxmox-storage-api.test.ts` com 22 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-storage-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-storage-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-storage.test.tsx` | Passed: `bun test web/tests/modules/proxmox-storage.test.tsx` com 18 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-storage.test.ts` | Passed: `bun test shared/tests/tui-proxmox-storage.test.ts` com 69 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-storage.test.ts` | Passed: `bun test shared/tests/proxmox-storage.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-006, AC-010, AC-013, AC-016, AC-019, AC-022 | Unidade | `shared/tests/proxmox-storage.test.ts` | Passed: `bun test shared/tests/proxmox-storage.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-009, AC-010, AC-020, AC-023 | Unidade | `shared/tests/proxmox-storage-write.test.ts` | Passed: `bun test shared/tests/proxmox-storage-write.test.ts` com 35 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-storage-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-storage-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 3987 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-storage.test.ts shared/tests/proxmox-storage-write.test.ts shared/tests/proxmox-storage-api.test.ts shared/tests/proxmox-storage-mcp.test.ts web/tests/modules/proxmox-storage.test.tsx shared/tests/tui-proxmox-storage.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar os armazenamentos definidos) em `shared/tests/proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (detalhe de um armazenamento) em `shared/tests/proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (o segredo nunca aparece na leitura) em `shared/tests/proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar armazenamento de pasta e nfs) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (criar armazenamento com segredo) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (criar sobre o que já existe no nó) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (alterar um armazenamento) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (remover um armazenamento) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (trocar o segredo e proteger o que é do sistema) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-002, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-storage-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (armazenamentos pela api do serviço) em `shared/tests/proxmox-storage-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de armazenamento pela api) em `shared/tests/proxmox-storage-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e limites) em `shared/tests/proxmox-storage-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de armazenamento no mcp) em `shared/tests/proxmox-storage-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-004, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações sem segredo) em `shared/tests/proxmox-storage-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e recusas) em `shared/tests/proxmox-storage-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-004, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: lista e detalhe dos armazenamentos) em `web/tests/modules/proxmox-storage.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: criar, alterar e remover) em `web/tests/modules/proxmox-storage.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-storage.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: armazenamentos) em `shared/tests/tui-proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-storage.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: mudar armazenamentos) em `shared/tests/tui-proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-storage.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-storage.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-storage.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura dos armazenamentos definidos, dos campos de cada tipo, do uso por nó e de quem usa cada um, sem valor de segredo, em `shared/proxmox/storage.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-006, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-006","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/storage.ts"],"commands":[{"run":"bun test shared/tests/proxmox-storage.test.ts shared/tests/proxmox-storage-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução de criar, alterar e remover, com a validação por tipo, a leitura da senha e as proteções, em `shared/proxmox/storage.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/storage.ts"],"commands":[{"run":"bun test shared/tests/proxmox-storage.test.ts shared/tests/proxmox-storage-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands `proxmox storage list`, `show`, `create`, `set` e `remove` em `shared/commands/proxmox.ts`, mantendo `proxmox storage` sem subcommand como hoje — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-002"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-storage.test.ts shared/tests/proxmox-storage-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura, a de criação com senha e a de troca de senha em `shared/service/api/routes/proxmox.ts`, aceitar os três commands de escrita em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-006, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-003, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-006","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-003","NFR-001","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-storage-api.test.ts shared/tests/proxmox-storage-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_storage_config` e `proxmox_storage_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-006, AC-010, AC-013, AC-015, AC-016, AC-017, AC-019, AC-022, AC-023, US-003, FR-004, NFR-002, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-storage-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-006","AC-010","AC-013","AC-015","AC-016","AC-017","AC-019","AC-022","AC-023","US-003","FR-004","NFR-002","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-storage-api.test.ts shared/tests/proxmox-storage-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem dos armazenamentos em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe do armazenamento, em `web/src/modules/proxmox/StorageSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-005, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-005","NFR-001"],"files":["web/src/modules/proxmox/StorageSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-storage.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar armazenamento, com os campos por tipo e o campo de senha, em `web/src/modules/proxmox/StorageDialog.tsx`, com story — Refs: AC-003, AC-004, AC-006, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-003","AC-004","AC-006","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/StorageDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-storage.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar armazenamento em `web/src/modules/proxmox/StorageRemoveDialog.tsx`, com story, a leitura e o envio com senha em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/storage-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-009, AC-010, AC-018, AC-019, AC-020, AC-023, US-003, FR-005, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-storage.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-009","AC-010","AC-018","AC-019","AC-020","AC-023","US-003","FR-005","NFR-003"],"files":["web/src/modules/proxmox/StorageRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/storage-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-storage.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela dos armazenamentos na TUI em `shared/tui/proxmox-storage.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-006, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-006, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-storage.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-006","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-006","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-storage.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-storage.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-003, FR-004 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-003","FR-004"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-storage-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0099 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.113`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha vazando em plano, registro ou histórico → ela só entra pela entrada
  padrão, por variável de ambiente, por campo escondido ou por rota própria
  que não grava o corpo, e cada superfície tem teste que procura o valor.
- Remover a definição de um armazenamento em uso → recusa quando há discos
  de máquinas, aviso para imagens, backups e agendamentos.
- Campo aceito ou recusado pelo Proxmox de forma diferente da documentação
  → o lote 1 confere os campos de cada tipo nos fontes públicos e registra
  o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Datastore.Audit` para ler e `Datastore.Allocate`
  para criar, alterar e remover, em `/storage`. A lista vem da documentação
  da API e não foi conferida num servidor; o lote dos manuais confere nos
  fontes públicos do Proxmox.
- A leitura da definição não devolve a senha; o lote 1 confere nos fontes
  públicos quais campos a API devolve e mascara o que for segredo.

### 17. Decisões

- **DEC-001**: esta spec cobre pasta, NFS, CIFS, Proxmox Backup Server,
  LVM, LVM thin e ZFS, sobre o que já existe no nó; os demais tipos só na
  leitura; cluster, usuários, firewall e SDN vão para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha entra por `--password-stdin` ou `--password-env` na
  CLI, por `POST /storages` e `PUT /storages/:storage/secret` na API e na
  web, e por campo escondido na TUI. A rota de operações e o MCP não a
  recebem: pelo MCP, criar armazenamento CIFS ou Proxmox Backup Server e
  trocar senha são recusados com a indicação das outras superfícies.
- **DEC-004**: a chave de criptografia do Proxmox Backup Server fica fora;
  a leitura diz só se há uma.
- **DEC-005**: remover tira só a definição. O armazenamento do sistema não
  é removido, e um com discos de máquinas também não.
- **DEC-006**: `proxmox storage` sem subcommand e a tool `proxmox_storage`
  seguem como hoje (o uso por nó). Os commands novos ficam sob
  `proxmox storage`, e no MCP há duas tools novas:
  `proxmox_storage_config` (leitura das definições) e
  `proxmox_storage_action` (as três escritas).
- **DEC-007**: na web os armazenamentos ficam na seção Armazenamento que já
  existe, sem rota nova.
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
| 2026-12-26 | 8 | Estimativa inicial: leitura, criação, alteração e remoção de armazenamentos do Proxmox nas cinco superfícies, com o segredo de CIFS e de Proxmox Backup Server fora de argumento e de contexto de agente, sem tabela nova. |
