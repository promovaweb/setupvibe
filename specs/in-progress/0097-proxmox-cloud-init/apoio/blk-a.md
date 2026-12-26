# Especificação integrada: Proxmox VE: cloud-init

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0097 |
| Slug | 0097-proxmox-cloud-init |
| Status | Draft |
| Effort | 7 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0096 com o cloud-init das VMs: um módulo de lógica novo, cinco commands, uma rota de leitura, duas tools no MCP, uma seção e três diálogos na web com mockup e Storybook, telas novas na TUI e manuais de quatro edições em dois idiomas. A senha do cloud-init fica fora de todas as superfícies. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpjz |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Cloud-init no detalhe da VM na web e tela do cloud-init na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0094 a 0096 deixaram o SetupVibe 2 criar máquinas, clonar
modelos, baixar imagens e mexer em discos, placas, mídia e ordem de boot.
Uma VM clonada de um modelo de imagem de nuvem ainda sai sem usuário, sem
chave de SSH e sem endereço: o operador abre a interface do Proxmox para
preencher a aba Cloud-Init antes do primeiro início. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim; a spec 0096 deixou o cloud-init para esta.

#### Resultado desejado

O operador vê o cloud-init de uma VM, grava usuário, chaves públicas de
SSH, endereço de cada placa e DNS, cria ou remove a unidade, regenera a
imagem e lê a configuração que a VM vai receber, sempre com plano antes.
Tudo existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado, e a senha do cloud-init não passa por nenhuma superfície.

#### Métricas de sucesso

- Uma VM clonada de um modelo de nuvem sobe com usuário, chave e endereço
  sem abrir a interface do Proxmox.
- Nenhuma requisição de escrita sai com máquina, placa, endereço, chave,
  armazenamento ou posição inválida.
- Nenhuma saída, resposta ou registro traz a senha do cloud-init nem o
  resumo criptográfico dela.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0096 em 26/12/2026:
  `shared/proxmox/resources.ts` lê o detalhe do guest com discos, leitores,
  placas e ordem de boot; `shared/proxmox/guest-media.ts` reconhece a
  unidade de cloud-init (`isCloudInit`) e nunca a troca por mídia;
  `shared/proxmox/guest-hardware.ts` grava discos e placas e apaga volumes
  sem uso; `shared/proxmox/guest-config.ts` grava a configuração do guest e
  espera a tarefa; `shared/proxmox/provision.ts` lista os armazenamentos
  que aceitam discos. Nenhum módulo lê `ciuser`, `sshkeys` ou `ipconfigN`.

#### Fontes e contexto consultados

- `specs/completed/0096-proxmox-midia-boot-mover-disco/spec.md` e os
  relatórios dos cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`,
  `shared/tui/proxmox-media.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): o cloud-init é configuração da VM,
  gravada por `POST /nodes/{node}/qemu/{vmid}/config`: `ciuser`,
  `cipassword`, `sshkeys` (as chaves, uma por linha, codificadas como URL),
  `ipconfig[n]` (`ip=<dhcp|CIDR>`, `gw=`, `ip6=<auto|dhcp|CIDR>`, `gw6=`),
  `nameserver`, `searchdomain`, `ciupgrade`, `citype` e `cicustom`. A
  unidade é um disco com o volume `<armazenamento>:cloudinit`. As mudanças
  pendentes vêm de `GET /nodes/{node}/qemu/{vmid}/cloudinit`, a imagem é
  gerada de novo por `PUT` no mesmo caminho e a configuração gerada vem de
  `GET /nodes/{node}/qemu/{vmid}/cloudinit/dump` (`type`: `user`,
  `network` ou `meta`).
- `pvesh get|set|create <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: o cloud-init fica nesta spec; console, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes
  (DEC-001).
- Senha: o PR-004 proíbe segredo em argumento, corpo de operação e contexto
  de agente. O acesso é por chave pública de SSH; a senha já gravada pode
  ser tirada, não definida (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Ler o cloud-init de uma VM, com os campos pendentes.
- Gravar usuário, chaves públicas de SSH, rede de cada placa, servidor de
  nomes, domínio de busca e atualização de pacotes, e tirar a senha.
- Criar e remover a unidade de cloud-init.
- Regenerar a imagem e ler a configuração gerada.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Definir a senha do cloud-init.
- Arquivos próprios de cloud-init (`cicustom`) e o tipo (`citype`): a
  leitura mostra, a gravação fica para depois.
- Importar imagem de nuvem como disco e criar o modelo a partir dela.
- Cloud-init em contêiner, que o Proxmox não tem.
- Console, redes do nó, cluster, usuários e firewall do Proxmox.
- Proxmox Backup Server.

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
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Configurar o acesso e a rede de uma VM (P1)

Como operador, quero gravar usuário, chave de SSH e endereço no cloud-init
de uma VM, para que ela suba pronta para o primeiro acesso.

**Por que P1**: sem isso a VM clonada de um modelo de nuvem não aceita
login nem tem endereço conhecido.
**Teste independente**: `guest cloudinit set 100 --user admin --ip
net0=dhcp --yes` enviar `ciuser` e `ipconfig0` e regenerar a imagem.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Cuidar da unidade e conferir o que a VM recebe (P2)

Como operador, quero criar a unidade de cloud-init, regenerar a imagem e
ler a configuração gerada, para preparar um modelo e conferir antes de
ligar a VM.

**Por que P2**: os modelos prontos já trazem a unidade; isso serve a quem
monta o próprio modelo e a quem depura.
**Teste independente**: `guest cloudinit drive 110 --storage local-lvm
--yes` gravar `ide2` com `local-lvm:cloudinit`.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-002

#### US-003 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as duas tools novas aparecem no MCP e a seção
Cloud-init aparece no detalhe da VM na web e na aba Proxmox da TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003

