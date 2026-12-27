# Especificação integrada: Proxmox VE: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0104 |
| Slug | 0104-proxmox-arquivos |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0103 com o envio de arquivos em fluxo, o modelo a partir de imagem de nuvem e os arquivos próprios de cloud-init: um módulo de lógica novo, uns oito commands e quatro opções novas, rotas de leitura, uma rota de envio em fluxo e uma de conteúdo, duas tools no MCP, três diálogos e uma seção na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. O envio em fluxo é o primeiro do projeto, e o conteúdo de um arquivo de cloud-init pode trazer segredo. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqk6 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção de imagens e seção Arquivos de cloud-init na página do Proxmox, na web, e as telas correspondentes na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0103 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos, acesso, firewall e cluster do Proxmox. As imagens ainda têm
três buracos. O nó baixa uma ISO por URL, mas o operador não envia uma que
está no computador dele. Uma imagem de nuvem (o `.qcow2` do Ubuntu ou do
Debian) não vira modelo sem uma sequência de comandos `qm` no nó. E o
cloud-init só aceita os campos gerados: os arquivos próprios (`cicustom`)
são lidos, mas não há como gravá-los nem apontar a máquina para eles. O
Luiz pediu em 23/12/2026 o "suport total para manipulação do proxmox tanto
por api quando local" e "tudo que for possivel fazer", e em 26/12/2026
mandou seguir o programa até o fim.

#### Resultado desejado

O operador envia uma ISO, um modelo de contêiner ou uma imagem de disco do
computador, cria um modelo de máquina a partir de uma imagem de nuvem com
um command, e mantém os arquivos próprios de cloud-init, pela CLI, pela
API, pelo MCP, pela web e pela TUI, sem carregar arquivos grandes na
memória e sem expor o conteúdo de um arquivo de cloud-init.

#### Métricas de sucesso

- Uma ISO de vários gigabytes sai do computador e chega ao armazenamento
  com progresso, sem estourar a memória do serviço.
- Um modelo de Ubuntu ou Debian de nuvem fica pronto para clonar com um
  command e um plano que mostra os passos.
- Um arquivo de cloud-init é gravado e ligado a uma máquina sem o conteúdo
  aparecer em plano, registro, histórico ou contexto de agente.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0103 em 27/12/2026:
  `shared/proxmox/images.ts` lista ISOs e modelos de contêiner, baixa por
  URL (`download-url`) e remove; `shared/proxmox/storage.ts` já conhece os
  conteúdos `import` e `snippets`; `shared/proxmox/resources.ts` lê o
  `cicustom` da máquina; `proxmox guest cloudinit set` muda os campos
  gerados (spec 0097); `shared/proxmox/provision.ts` cria máquinas (spec
  0093). Não há envio de arquivo, conteúdo `import` nas imagens, command de
  modelo a partir de imagem nem escrita de snippets.
- A spec 0103 mostrou que nem toda rota do Proxmox serve a um token e que o
  `pvesh` da conexão local tem limites; o mesmo cuidado vale aqui.

#### Fontes e contexto consultados

- `specs/completed/0094-proxmox-criar-configurar/`,
  `specs/completed/0096-*` e `0097-*` (imagens e cloud-init) e
  `specs/completed/0100-proxmox-armazenamentos/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`):
  `POST /nodes/{node}/storage/{storage}/upload` (multipart, `content` entre
  `iso`, `vztmpl` e `import`, `filename`, `checksum`,
  `checksum-algorithm`); `POST .../download-url` com `content` `import`;
  `GET` e `DELETE .../content/{volume}`; `POST /nodes/{node}/qemu` com
  `scsi0` `<armazenamento>:0,import-from=<volume>`, `ide2`
  `<armazenamento>:cloudinit`, `serial0`, `vga`, `boot` e `agent`;
  `PUT .../qemu/{vmid}/resize`; `POST .../qemu/{vmid}/template`;
  `PUT .../qemu/{vmid}/config` com `cicustom`.
- A API não envia nem lê o conteúdo de snippets: eles são arquivos na pasta
  `snippets/` de um armazenamento de pasta.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: envio de arquivo, imagem de disco, modelo a partir de imagem e
  arquivos de cloud-init ficam nesta spec. Importar OVA e OVF, converter
  formatos e o envio de backups ficam fora (DEC-001).
- Snippets: como a API do Proxmox não grava nem lê o conteúdo, escrever,
  ler e remover valem pela conexão local, no arquivo; por token, o command
  lista, recusa o resto e mostra o caminho no nó (DEC-003).
- Conteúdo de snippet: tratado como segredo possível, pela regra PR-004
  (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Imagens de disco na lista de imagens e os destinos de envio.
- Enviar ISO, modelo de contêiner e imagem de disco do computador.
- Baixar uma imagem de disco pela URL e remover uma imagem de disco.
- Criar um modelo de máquina a partir de uma imagem de disco.
- Listar, ler, gravar e remover arquivos de cloud-init, e apontar a máquina
  para eles.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Importar OVA e OVF e converter formatos de disco.
- Enviar backups e restaurar de um arquivo do computador.
- Editor de YAML com validação de esquema do cloud-init.
- Modelo de contêiner a partir de imagem (já existe a criação pelo
  catálogo).

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o
  conteúdo de arquivo, que o MCP não lê nem recebe (PR-004).
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso e arquivos temporários pequenos;
  nenhum teste chama um servidor Proxmox real nem roda `pvesh` ou `qm`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o que há para usar (P1)

Como operador, quero ver as imagens de disco, onde posso enviar um arquivo
e os arquivos de cloud-init com quem os usa, para escolher antes de criar.

**Por que P1**: sem a leitura, o envio e o modelo não têm destino nem
origem.
**Teste independente**: `image list --kind disk --json` devolver a imagem
de nuvem do armazenamento.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Enviar, montar o modelo e manter os arquivos (P1)

Como operador, quero enviar um arquivo do meu computador, criar um modelo a
partir de uma imagem de nuvem e gravar arquivos de cloud-init, sem
sobrescrever nem apagar o que está em uso.

**Por que P1**: é a ação que a spec entrega.
**Teste independente**: `image upload` enviar em multipart e
`image template` criar a máquina com `import-from` e convertê-la.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o envio, o modelo e os arquivos de cloud-init na API,
no MCP, na web e na TUI, para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_files` e `proxmox_files_action`
aparecem no MCP, a seção Arquivos de cloud-init na web e a tela na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar imagens de disco e armazenamentos que aceitam envio

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Imagens de disco

  Scenario: imagens de disco na lista
    Given o armazenamento "local" com "noble-server-cloudimg-amd64.qcow2" no conteúdo de importação
    When o operador roda "proxmox image list --kind disk --json"
    Then a saída traz o volume, o tipo "disk", o formato, o armazenamento, o nó e o tamanho

  Scenario: os três tipos juntos
    When o operador roda "proxmox image list"
    Then ISOs, modelos de contêiner e imagens de disco aparecem, cada um com o tipo

  Scenario: onde enviar
    When o operador roda "proxmox image targets --json"
    Then a saída traz, por nó, os armazenamentos que aceitam cada tipo e o espaço livre de cada um
```

#### AC-002 — Listar os arquivos de cloud-init

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Arquivos de cloud-init

  Scenario: lista
    Given o armazenamento "local" com os snippets "base-user.yaml" e "rede.yaml"
    When o operador roda "proxmox snippet list --json"
    Then a saída traz cada arquivo com o volume, o nome, o armazenamento, o nó, o tamanho e as máquinas que o usam

  Scenario: filtro
    When o operador roda "proxmox snippet list --storage local --node pve1"
    Then só os arquivos desse armazenamento e desse nó aparecem

  Scenario: nenhum armazenamento aceita snippets
    Then a saída diz isso e mostra como ligar o conteúdo num armazenamento de pasta
```

#### AC-003 — Ler um arquivo de cloud-init e a ligação da máquina

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Conteúdo e uso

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
    Then a saída traz, em "custom", o volume de cada parte (user, network, meta, vendor) e se o arquivo existe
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
      | command                                         | motivo                                    |
      | proxmox snippet show local:snippets/nada.yaml   | o arquivo não existe, com os que existem  |
      | proxmox snippet show local:iso/debian.iso       | o volume não é um snippet                 |
      | proxmox snippet list --storage nada             | o armazenamento não existe                |
      | proxmox image list --kind disco                 | o tipo é inválido                         |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a lista traz os arquivos dos outros nós e avisa do nó que não respondeu
```

#### AC-005 — Enviar um arquivo do computador

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-005
Feature: Envio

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
    Then o arquivo é lido em fluxo, sem ser carregado inteiro na memória, e o progresso mostra os bytes enviados
```

#### AC-006 — Baixar uma imagem de disco pela URL

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Imagem de disco por URL

  Scenario: plano
    When o operador roda "proxmox image download --node pve1 --storage local --kind disk --url <URL de uma .qcow2> --dry-run"
    Then o plano mostra o conteúdo "import" e o nome do arquivo

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/storage/local/download-url com content "import"

  Scenario: extensão que não é de disco
    Then "--kind disk" com uma ".iso" é recusado

  Scenario: armazenamento que não aceita importação
    Then o command recusa e mostra os que aceitam
```

#### AC-007 — Criar um modelo a partir de uma imagem de nuvem

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-007
Feature: Modelo de imagem de nuvem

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
    Then o resultado diz que a máquina 9000 ficou criada e não é modelo, e mostra o command que termina o trabalho
```

#### AC-008 — Escrever e remover arquivos de cloud-init

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-008
Feature: Snippets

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
    And remover vale: a requisição é DELETE /nodes/pve1/storage/local/content/local:snippets/base-user.yaml
```

#### AC-009 — Apontar a máquina para os arquivos próprios

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-009
Feature: cicustom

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
    Then a requisição leva só as partes que sobram, ou "delete" com "cicustom" quando não sobra nenhuma
```

#### AC-010 — Remover uma imagem de disco

**Cobre**: US-002, FR-002, FR-003, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @NFR-003 @AC-010
Feature: Remoção de imagem

  Scenario: plano
    When o operador roda "proxmox image remove local:import/noble-server-cloudimg-amd64.qcow2 --dry-run"
    Then o plano mostra o volume, o tamanho e os modelos criados a partir dele por "image template", que não dependem do arquivo

  Scenario: execução
    When o operador confirma com "--confirm local:import/noble-server-cloudimg-amd64.qcow2"
    Then a requisição é DELETE /nodes/pve1/storage/local/content/local:import/noble-server-cloudimg-amd64.qcow2

  Scenario: volume que não existe
    Then o command recusa com as imagens que existem
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-003 @AC-011
Feature: Validação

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
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Arquivos pela API do serviço

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Leituras pela API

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
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Envio e operações pela API

**Cobre**: US-003, FR-005, NFR-002, NFR-003

```gherkin
@US-003 @FR-005 @NFR-002 @NFR-003 @AC-013
Feature: Mudar pela API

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
    Then o arquivo é gravado, e o conteúdo não entra no histórico nem no registro
```

#### AC-014 — API: erros e limites

**Cobre**: US-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @AC-014
Feature: Erros pela API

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
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools de arquivos no MCP

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-015
Feature: Arquivos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_files" e "proxmox_files_action" aparecem e o total é 95

  Scenario: leitura
    When o cliente chama "proxmox_files" com o recurso "images"
    Then o resultado traz as imagens como o command

  Scenario: os outros recursos
    Then "targets" e "snippets" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações sem conteúdo de arquivo

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-016
Feature: Mudar pelo MCP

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
    And o esquema não tem campo de conteúdo, e uma chamada com um é recusada sem repetir o valor
```

#### AC-017 — MCP: edições, paridade e limites

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites no MCP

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
      | um caminho com extensão não aceita  | a extensão não é de imagem      |
```

#### AC-018 — Web: imagens de disco e arquivos de cloud-init

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-018
Feature: Imagens e snippets na página do Proxmox

  Scenario: imagens de disco
    When o operador abre /proxmox
    Then a seção de imagens mostra ISOs, modelos de contêiner e imagens de disco, com o tipo, e os botões Enviar e Criar modelo

  Scenario: arquivos de cloud-init
    Then a seção Arquivos de cloud-init mostra a lista em tabela com a coluna ID, o armazenamento, o nó, o tamanho e as máquinas que usam

  Scenario: detalhe
    When o operador abre um arquivo
    Then o detalhe mostra o conteúdo mascarado em fonte mono e as máquinas que o usam

  Scenario: conexão por token
    Then o detalhe diz que o conteúdo só é lido pela conexão local e mostra o caminho no nó
```

#### AC-019 — Web: enviar, criar modelo e editar arquivos

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-019
Feature: Mudar pela web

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
    Then no cloud-init da máquina, cada parte tem uma lista dos arquivos, e a operação leva só o que mudou
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-007, NFR-001, NFR-003

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @AC-020
Feature: Estados

  Scenario: arquivo que já existe
    Then o plano recusado mostra o toggle que envia "overwrite", com as máquinas que usam o arquivo

  Scenario: remover arquivo em uso
    Then o plano recusado mostra as máquinas e o toggle que envia "force"

  Scenario: envio interrompido
    Then Cancelar interrompe o envio, e fechar a aba durante o envio pede confirmação

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nenhum armazenamento que aceite o tipo, sem espaço, extensão recusada, plano recusado, enviando, erro do Proxmox e resultado
```

#### AC-021 — TUI: imagens de disco e arquivos de cloud-init

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-021
Feature: Arquivos na aba Proxmox da TUI

  Scenario: imagens
    When o operador abre as imagens
    Then a lista traz ISOs, modelos de contêiner e imagens de disco, com o tipo, e as ações de enviar e de criar modelo

  Scenario: arquivos de cloud-init
    When o operador aperta a tecla dos arquivos de cloud-init
    Then a tela mostra a lista com armazenamento, nó, tamanho e uso, e o painel com o conteúdo mascarado

  Scenario: conexão por token
    Then o painel diz que o conteúdo só é lido pela conexão local e mostra o caminho no nó
```

#### AC-022 — TUI: enviar, criar modelo e editar arquivos

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-022
Feature: Mudar pela TUI

  Scenario: enviar
    When o operador digita o caminho do arquivo e escolhe o destino
    Then a ação segue plano, confirmação, progresso com os bytes enviados e resultado

  Scenario: criar modelo
    Then o formulário pede a imagem, o id, o nome e o armazenamento, e o plano mostra os passos

  Scenario: escrever um arquivo de cloud-init
    Then o formulário pede o nome e o caminho do arquivo de origem, e o plano não mostra o conteúdo

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-003 @NFR-004 @AC-023
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then sobrescrever um arquivo e remover um arquivo em uso pedem a confirmação a mais

  Scenario: quadros de referência
    Then a lista de imagens com as de disco, a tela dos arquivos de cloud-init, o formulário de modelo e o progresso do envio têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox image list` (com o tipo `disk`), `image targets`, `proxmox snippet list` e `show` e `proxmox guest cloudinit` devem ler as imagens de disco, os armazenamentos que aceitam cada envio, os arquivos de cloud-init com quem os usa, o conteúdo mascarado e os arquivos próprios de cada máquina.
- **FR-002**: `proxmox image upload`, `image download --kind disk` e `image remove` devem enviar um arquivo do computador em fluxo, baixar uma imagem de disco pela URL e remover uma imagem, com o tipo pela extensão, a soma de verificação, a validação antes do envio e o progresso.
- **FR-003**: `proxmox image template` deve criar um modelo de máquina a partir de uma imagem de disco num command só: criar a máquina, importar o disco, pôr a unidade de cloud-init, o console serial e a ordem de boot, aumentar o disco quando pedido e converter em modelo, com o plano dos passos e o resultado de cada um.
- **FR-004**: `proxmox snippet write` e `remove` e as opções `--custom-user`, `--custom-network`, `--custom-meta` e `--custom-vendor` de `proxmox guest cloudinit set` devem gravar e remover arquivos de cloud-init e apontar a máquina para eles, com valor atual e novo no plano e as recusas de arquivo que já existe ou que está em uso.
- **FR-005**: A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{images,image-targets,snippets,snippets/content}`, receber o envio em fluxo em `POST /images/upload` e o conteúdo de um snippet em `PUT /snippets/content`, aceitar as outras escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_files` (leitura) e `proxmox_files_action` (envio por caminho, imagem de disco por URL, modelo, snippet por caminho, remoções e arquivos próprios da máquina, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem conteúdo de arquivo.
- **FR-007**: A web deve mostrar as imagens de disco, o envio com progresso e o formulário de modelo na seção de imagens, a seção Arquivos de cloud-init com lista, detalhe, escrita e remoção, e os arquivos próprios no cloud-init da máquina.
- **FR-008**: A aba Proxmox da TUI deve ter as imagens de disco, o envio, o formulário de modelo e a tela dos arquivos de cloud-init, cada ação com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o arquivo, o volume, o armazenamento ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: o conteúdo de um arquivo de cloud-init não passa por corpo de operação nem pelo contexto de um agente, não aparece em plano, registro nem histórico, e a leitura mascara os valores de senha.
- **NFR-003**: um envio não carrega o arquivo na memória nem o grava em disco no caminho; não sobrescreve um arquivo nem remove um arquivo em uso sem a confirmação a mais, que o MCP não tem; e um passo que falha na criação do modelo diz o que ficou feito.
- **NFR-004**: paridade: o teste de paridade cobre os commands novos de imagem e de snippet nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Arquivo de vários gigabytes: lido e repassado em fluxo; o progresso vem
  dos bytes enviados; cancelar interrompe o envio.
- Conexão local: o envio não passa pela API; o arquivo é copiado para a
  pasta do armazenamento quando ele é de pasta, e recusado com o motivo
  quando não é.
- Arquivo que já existe no destino: recusado sem `--overwrite`.
- Extensão que não é de imagem, nome com barra ou `..`, armazenamento que
  não aceita o tipo, sem espaço livre: recusados antes do envio.
- Soma de verificação que não bate: o Proxmox recusa e apaga o arquivo; o
  erro chega inteiro.
- Modelo: id em uso, volume que não é imagem de disco, armazenamento de
  destino que não aceita discos, ponte que não existe: recusados antes.
  Passo que falha no meio: o resultado diz o que ficou feito e o command
  que termina.
- Imagem de disco removida depois de criado o modelo: o modelo segue, o
  disco foi copiado.
- Snippets por token de API: a lista e a remoção; ler e gravar dizem o
  caminho no nó e o motivo. Sem `Datastore.Allocate` a lista vem vazia sem
  erro, e a leitura avisa.
- Snippet em uso por uma máquina: remover pede `--force`; sobrescrever
  pede `--overwrite` e o plano mostra as máquinas.
- Conteúdo com senha: mascarado na leitura; `--reveal` só na CLI, num
  terminal.
- `cicustom`: a parte `user` substitui o usuário, a senha e as chaves
  gerados, e o plano avisa; o volume precisa existir e ser um snippet.
- Token sem `Datastore.AllocateTemplate` ou `VM.Allocate`: a ação falha com
  a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0103 é a base: transporte,
conexões, a lista de imagens e o download por URL, a criação de máquinas, o
cloud-init e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/files.ts`: a leitura das imagens de disco, dos destinos e
  dos snippets, e os planos e a execução do envio em fluxo, do modelo a
  partir de imagem, da escrita e da remoção de snippets e dos arquivos
  próprios da máquina.
- `shared/proxmox/transport.ts`: o envio de um corpo em fluxo, que o
  transporte ainda não tem.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox image` e
  `proxmox snippet`, e as opções novas de `proxmox guest cloudinit set`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura `/images` (com o tipo `disk`), `/image-targets`,
`/snippets` e `/snippets/content`. Duas rotas de escrita próprias:
`POST /images/upload`, que recebe o arquivo no corpo e o repassa em fluxo,
e `PUT /snippets/content`, com sessão. As outras escritas são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `SnippetSection`, `SnippetDialog`, `SnippetRemoveDialog`,
`ImageUploadDialog` e `ImageTemplateDialog` em `web/src/modules/proxmox/`,
ligados em `ProxmoxPage`. TUI: `shared/tui/proxmox-files.ts`, ligado em
`shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

O envio e o download devolvem uma tarefa do Proxmox; a criação do modelo é
uma sequência de tarefas. O command acompanha cada uma como as outras
operações longas do módulo. O envio pela API do serviço é uma operação com
progresso pelos bytes repassados.

#### Estrutura de arquivos

```text
shared/proxmox/{files,transport}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-files}.ts
shared/tests/proxmox-{files,files-write,files-api,files-mcp}.test.ts
shared/tests/tui-proxmox-files.test.ts
web/src/modules/proxmox/{SnippetSection,SnippetDialog,SnippetRemoveDialog}.tsx
web/src/modules/proxmox/{ImageUploadDialog,ImageTemplateDialog}.tsx
web/src/modules/proxmox/files-messages.ts
web/tests/modules/proxmox-files.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. As imagens, os modelos e os arquivos vivem no Proxmox.

#### Estados e transições

Um envio passa por plano, enviando, tarefa do Proxmox e resultado, ou
cancelado. A criação do modelo passa pelos passos na ordem e para no que
falhar.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, sem o conteúdo de nenhum arquivo.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção de imagens (com as de disco, Enviar e Criar modelo) e a seção
Arquivos de cloud-init na página do Proxmox, na web, e as telas
correspondentes na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, cluster, backups, agendamentos, as imagens (com as de disco, o envio e o modelo) e a seção Arquivos de cloud-init |
| `/proxmox/:connection/:vmid` | o detalhe da máquina, com os arquivos próprios no cloud-init |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos arquivos de cloud-init |

#### Fluxo de informação e navegação

`/proxmox` → imagens → Enviar → arquivo e destino → plano → progresso →
resultado → lista nova. Imagem de disco → Criar modelo → plano com os
passos → progresso → resultado. Arquivos de cloud-init → linha → detalhe →
Editar ou Remover → plano → resultado. Máquina → cloud-init → arquivos
próprios → plano. Na TUI: tecla → lista → ação → plano → confirmação →
progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Arquivos de
  cloud-init — **Destino**: a seção Arquivos de cloud-init de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Enviar: o arquivo (escolha ou arrastar), o nó, o armazenamento (só os que
  aceitam o tipo, com o espaço livre), o nome no destino e, opcional, a
  soma de verificação.
- Criar modelo: a imagem de disco, o id, o nome, o armazenamento dos
  discos, a memória, os núcleos, a ponte e o tamanho do disco.
- Novo arquivo de cloud-init: o nome, o armazenamento, o nó e o conteúdo
  (campo de texto em fonte mono, ou um arquivo do computador). Editar: o
  conteúdo.
- Arquivos próprios da máquina: uma lista por parte (user, network, meta,
  vendor), com "nenhum".
- Remover imagem e remover arquivo: ações independentes, com o plano que
  diz a consequência.

#### Composição e disposição

As imagens de disco entram na lista de imagens que já existe, com o tipo; a
barra da seção ganha Enviar, e a linha de uma imagem de disco, Criar
modelo. A seção Arquivos de cloud-init fica depois da de imagens, com um
`DataGrid` em largura total e a coluna ID (o nome do arquivo). O detalhe
abre num painel na mesma tela, com o conteúdo em fonte mono. Em 390 px a
tabela vira cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, barra de progresso) e os do módulo Proxmox das specs 0091 a
0103 (`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente
novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada,
nenhum armazenamento que aceite o tipo, sem espaço, extensão recusada,
arquivo que já existe, arquivo em uso, conteúdo só pela conexão local,
plano, plano recusado, enviando com progresso, cancelado, erro do Proxmox e
resultado. A linha da tabela é link por mouse e teclado, a barra de
progresso tem nome e valor acessíveis, e o campo de arquivo funciona por
teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Arquivos de cloud-init — Tarefa: T029
- **consultar**: a linha do arquivo é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de arquivo de cloud-init, de envio de arquivo e de modelo, aberto pelo botão de criar de cada seção — Tarefa: T030
- **editar**: ação de edição que abre o formulário com o conteúdo atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do arquivo, independente, que confirma a consequência antes de executar — Tarefa: T031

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
código. O transporte é injetado, como nas specs 0090 a 0103: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-files.test.ts` | Passed: `bun test shared/tests/proxmox-files.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-010, AC-011 | Unidade | `shared/tests/proxmox-files-write.test.ts` | Passed: `bun test shared/tests/proxmox-files-write.test.ts` com 32 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-007, AC-010, AC-011 | Unidade | `shared/tests/proxmox-files-write.test.ts` | Passed: `bun test shared/tests/proxmox-files-write.test.ts` com 32 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-008, AC-009, AC-011 | Unidade | `shared/tests/proxmox-files-write.test.ts` | Passed: `bun test shared/tests/proxmox-files-write.test.ts` com 32 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-files-api.test.ts` | Passed: `bun test shared/tests/proxmox-files-api.test.ts` com 21 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-files-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-files-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-files.test.tsx` | Passed: `bun test web/tests/modules/proxmox-files.test.tsx` com 24 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-files.test.ts` | Passed: `bun test shared/tests/tui-proxmox-files.test.ts` com 45 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-files.test.ts` | Passed: `bun test shared/tests/proxmox-files.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-008, AC-013, AC-016, AC-019, AC-022 | Unidade | `shared/tests/proxmox-files.test.ts` | Passed: `bun test shared/tests/proxmox-files.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-005, AC-007, AC-010, AC-011, AC-013, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-files-write.test.ts` | Passed: `bun test shared/tests/proxmox-files-write.test.ts` com 32 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-files-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-files-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4704 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-files.test.ts shared/tests/proxmox-files-write.test.ts shared/tests/proxmox-files-api.test.ts shared/tests/proxmox-files-mcp.test.ts web/tests/modules/proxmox-files.test.tsx shared/tests/tui-proxmox-files.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar imagens de disco e armazenamentos que aceitam envio) em `shared/tests/proxmox-files.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (listar os arquivos de cloud-init) em `shared/tests/proxmox-files.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (ler um arquivo de cloud-init e a ligação da máquina) em `shared/tests/proxmox-files.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-files.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (enviar um arquivo do computador) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (baixar uma imagem de disco pela url) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (criar um modelo a partir de uma imagem de nuvem) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (escrever e remover arquivos de cloud-init) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (apontar a máquina para os arquivos próprios) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (remover uma imagem de disco) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-files-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (arquivos pela api do serviço) em `shared/tests/proxmox-files-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (envio e operações pela api) em `shared/tests/proxmox-files-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e limites) em `shared/tests/proxmox-files-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de arquivos no mcp) em `shared/tests/proxmox-files-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações sem conteúdo de arquivo) em `shared/tests/proxmox-files-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e limites) em `shared/tests/proxmox-files-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: imagens de disco e arquivos de cloud-init) em `web/tests/modules/proxmox-files.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: enviar, criar modelo e editar arquivos) em `web/tests/modules/proxmox-files.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-files.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: imagens de disco e arquivos de cloud-init) em `shared/tests/tui-proxmox-files.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-files.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: enviar, criar modelo e editar arquivos) em `shared/tests/tui-proxmox-files.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-files.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-files.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-files.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura das imagens de disco, dos destinos de envio, dos arquivos de cloud-init com o uso, do conteúdo mascarado e dos arquivos próprios da máquina em `shared/proxmox/files.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-008, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-008","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/files.ts"],"commands":[{"run":"bun test shared/tests/proxmox-files.test.ts shared/tests/proxmox-files-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução do envio em fluxo, da imagem de disco por URL, da remoção, do modelo a partir de imagem, da escrita e da remoção de snippets e dos arquivos próprios da máquina, com a validação e as proteções, em `shared/proxmox/files.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/files.ts"],"commands":[{"run":"bun test shared/tests/proxmox-files.test.ts shared/tests/proxmox-files-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands novos de `proxmox image` e de `proxmox snippet` e as opções novas de `proxmox guest cloudinit set` em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-files.test.ts shared/tests/proxmox-files-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura, a rota de envio em fluxo e a rota do conteúdo de snippet em `shared/service/api/routes/proxmox.ts`, aceitar as outras escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-005, AC-007, AC-008, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-005","AC-007","AC-008","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-files-api.test.ts shared/tests/proxmox-files-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_files` e `proxmox_files_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-005, AC-007, AC-008, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-files-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-005","AC-007","AC-008","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-files-api.test.ts shared/tests/proxmox-files-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem dos arquivos de cloud-init em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe do arquivo, em `web/src/modules/proxmox/SnippetSection.tsx`, com as imagens de disco na seção de imagens, story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001"],"files":["web/src/modules/proxmox/SnippetSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-files.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar arquivo de cloud-init, de enviar arquivo com progresso e de criar modelo em `web/src/modules/proxmox/SnippetDialog.tsx`, `ImageUploadDialog.tsx` e `ImageTemplateDialog.tsx`, com story, e os arquivos próprios no cloud-init da máquina — Refs: AC-003, AC-004, AC-005, AC-007, AC-008, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-003","AC-004","AC-005","AC-007","AC-008","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002","NFR-003"],"files":["web/src/modules/proxmox/SnippetDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-files.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar arquivo de cloud-init e imagem de disco em `web/src/modules/proxmox/SnippetRemoveDialog.tsx`, com story, a leitura e os envios em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/files-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-005, AC-007, AC-010, AC-011, AC-013, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-files.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-005","AC-007","AC-010","AC-011","AC-013","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-003"],"files":["web/src/modules/proxmox/SnippetRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/files-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-files.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar as imagens de disco, o envio, o formulário de modelo e a tela dos arquivos de cloud-init na TUI em `shared/tui/proxmox-files.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-005, AC-007, AC-008, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-files.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-005","AC-007","AC-008","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-files.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-files.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-files-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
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

- Specs 0090 a 0103 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.117`.
- Proxmox VE 8 ou superior para o uso real; o conteúdo `import` existe a
  partir do 8.2.

#### Riscos

- Arquivo grande carregado na memória ou gravado em disco no caminho → o
  envio é em fluxo de ponta a ponta, com teste que confere que o corpo não
  é materializado.
- Conteúdo de snippet com senha vazando → só entra pela rota própria e por
  caminho de arquivo, mascarado na leitura, e cada superfície tem teste que
  procura o valor em toda a saída e em todo arquivo gravado.
- Sobrescrever ou apagar um arquivo que uma máquina usa → recusa com a
  lista das máquinas e confirmação a mais, que o MCP não tem.
- Modelo criado pela metade → o resultado diz o passo que falhou e o que
  ficou feito.
- Campo ou rota diferente da documentação (`import-from`, `upload` por
  token, o `pvesh` local sem multipart) → o lote 1 confere nos fontes e
  registra; o que não der sai do escopo com o motivo, como a DEC-008 da
  spec 0103.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Datastore.AllocateTemplate` no armazenamento para
  enviar, `Datastore.Allocate` para remover e para ver os snippets, `VM.Allocate` e
  `Datastore.AllocateSpace` para o modelo e `VM.Config.Cloudinit` para os
  arquivos próprios. A lista vem da documentação; os lotes 1 e 5 conferem
  nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre o envio de arquivo, a imagem de disco, o
  modelo a partir de imagem e os arquivos de cloud-init; OVA, OVF,
  conversão de formato e envio de backups ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: escrever, ler o conteúdo e remover snippets valem pela
  conexão local, no arquivo do armazenamento de pasta; por token, o command
  lista, recusa o resto antes de qualquer requisição e mostra o caminho no
  nó. Se o lote 1 achar nos fontes uma rota que sirva a um token, usa-a e
  registra.
- **DEC-004**: o conteúdo de um snippet é tratado como segredo possível:
  entra por caminho de arquivo na CLI e na TUI, por rota própria com sessão
  na API e na web, nunca pela rota de operações nem pelo MCP; a leitura
  mascara os valores de senha, e `--reveal` só existe na CLI, num terminal.
- **DEC-005**: sobrescrever um arquivo (`--overwrite`) e remover um snippet
  em uso (`--force`) pedem a confirmação a mais e não existem no MCP.
- **DEC-006**: os commands ficam sob `proxmox image` (`list` com `disk`,
  `targets`, `upload`, `download --kind disk`, `template`, `remove`) e
  `proxmox snippet` (`list`, `show`, `write`, `remove`), mais quatro opções
  em `proxmox guest cloudinit set`. No MCP há duas tools: `proxmox_files`
  (leitura, com `resource`) e `proxmox_files_action` (com `resource` e
  `action`).
- **DEC-007**: na web as imagens de disco entram na seção de imagens que já
  existe e os arquivos de cloud-init ganham uma seção, sem rota nova.
- **DEC-008**: o envio pela conexão local copia o arquivo para a pasta do
  armazenamento quando ele é de pasta; quando não é, recusa com o motivo.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-storage` e
  do `qemu-server`): a API apaga um snippet, então `snippet remove` vale
  também por token; ler e gravar o conteúdo seguem só pela conexão local.
  `image remove` de imagem de disco usa `--confirm <volume>`, como as
  outras imagens. O `upload` do Proxmox exige o tamanho do arquivo,
  substitui sem avisar e grava antes em `/var/tmp` do nó: o SetupVibe
  envia o tamanho, confere se o arquivo já existe antes de enviar e recusa
  o que não cabe no espaço livre. O `cicustom` vai por `POST /config`,
  que devolve tarefa. Um `.img` enviado como disco ganha a extensão do
  formato real, porque o conteúdo `import` não aceita `.img`. OVA e OVF
  não entram na lista de discos. Na leitura, `custom` do cloud-init vira
  um objeto por parte. A lista de snippets pede `Datastore.Allocate`: sem
  ele o Proxmox os omite sem erro, e a leitura avisa.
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
| 2026-12-27 | 8 | Estimativa inicial: envio de ISO, de modelo de contêiner e de imagem de disco em fluxo, modelo de máquina a partir de imagem de nuvem num command só, e arquivos próprios de cloud-init com leitura, escrita e ligação à máquina, nas cinco superfícies, sem tabela nova. |
