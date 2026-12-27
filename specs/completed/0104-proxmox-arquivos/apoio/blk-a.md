# Especificação integrada: Proxmox VE: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0104 |
| Slug | 0104-proxmox-arquivos |
| Status | Implementing |
| Effort | 9 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0103 com o envio de arquivos em fluxo, o modelo a partir de imagem de nuvem e os arquivos próprios de cloud-init: um módulo de lógica novo, uns oito commands e quatro opções novas, rotas de leitura, uma rota de envio em fluxo e uma de conteúdo, duas tools no MCP, três diálogos e uma seção na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. O envio em fluxo é o primeiro do projeto, e o conteúdo de um arquivo de cloud-init pode trazer segredo. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqk6 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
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

