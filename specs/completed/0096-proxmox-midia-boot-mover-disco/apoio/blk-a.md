# Especificação integrada: Proxmox VE: mídia de CD, ordem de boot, mover disco e rodar agendamento

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0096 |
| Slug | 0096-proxmox-midia-boot-mover-disco |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0095 com a mídia do leitor de CD, a ordem de boot, a mudança de armazenamento de um disco e a execução imediata de um agendamento: um módulo de lógica novo e dois ampliados, quatro commands, duas tools e duas ações novas no MCP, três diálogos novos e um ampliado na web com mockup e Storybook, telas novas na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpe5 |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (mídia, ordem de boot e mover disco no detalhe do guest e Rodar agora nos agendamentos, na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0094 e 0095 deixaram o SetupVibe 2 criar máquinas, baixar imagens
e mexer em discos e placas. Depois de instalar o sistema, o operador ainda
abre a interface do Proxmox para tirar a ISO do leitor, pôr o disco à
frente na ordem de boot, levar um disco para um armazenamento mais rápido
e disparar na hora um backup agendado. O Luiz pediu em 23/12/2026 o "suport
total para manipulação do proxmox tanto por api quando local" e "tudo que
for possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim; a
spec 0095 deixou a mídia, a ordem de boot e a mudança de armazenamento
para esta.

#### Resultado desejado

O operador troca ou ejeta a mídia de uma VM, vê e muda a ordem de boot,
move um disco ou um volume para outro armazenamento e roda agora um
agendamento de backup, sempre com plano antes e com a tarefa do Proxmox
acompanhada até o fim. Tudo existe na CLI, na TUI, na web, na API e no MCP,
pelo mesmo command registrado.

#### Métricas de sucesso

- Uma VM criada pelo SetupVibe é instalada e passa a iniciar pelo disco sem
  abrir a interface do Proxmox.
- Nenhuma requisição de escrita sai com máquina, leitor, ISO, dispositivo,
  disco, armazenamento, agendamento ou nó inválido.
- Um agendamento roda na hora com as mesmas opções que usa no horário.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0095 em 26/12/2026:
  `shared/proxmox/resources.ts` lê o detalhe do guest com discos, leitores
  de CD (`cdrom`), discos sem uso e o disco de boot (`bootDiskOf`);
  `shared/proxmox/guest-hardware.ts` acrescenta e remove discos e placas;
  `shared/proxmox/images.ts` e `provision.ts` listam as ISOs de um nó;
  `shared/proxmox/backup-jobs.ts` lê, cria, altera e remove agendamentos;
  `shared/proxmox/backups.ts` envia um backup avulso (`runBackup`) e espera
  a tarefa (`sendCopyTask`).

#### Fontes e contexto consultados

- `specs/completed/0095-proxmox-imagens-discos-placas/spec.md` e os
  relatórios dos cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`,
  `shared/tui/proxmox-hardware.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): a mídia e a ordem de boot são chaves da
  configuração da VM, gravadas por `POST /nodes/{node}/qemu/{vmid}/config`,
  que devolve o UPID: o leitor como `<volume>,media=cdrom` ou
  `none,media=cdrom`, e `boot` como `order=<dispositivo>;<dispositivo>`.
  Mover disco de VM em `POST /nodes/{node}/qemu/{vmid}/move_disk` (`disk`,
  `storage`, `delete`, `format`) e volume de contêiner em
  `POST /nodes/{node}/lxc/{vmid}/move_volume` (`volume`, `storage`,
  `delete`), os dois com UPID. Backup em `POST /nodes/{node}/vzdump`
  (`vmid`, `storage`, `mode`, `compress`, `notes-template`,
  `prune-backups`), com UPID; o agendamento é lido em
  `GET /cluster/backup/{id}`.
- `pvesh create|set <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: mídia, ordem de boot, mover disco e rodar agendamento ficam
  nesta spec; cloud-init, console, redes do nó, cluster, usuários, firewall
  e Proxmox Backup Server vão para as seguintes (DEC-001).
- Rodar agendamento: o Proxmox não tem uma rota que rode o agendamento
  inteiro; a interface dele envia um backup por nó. O SetupVibe faz o mesmo
  (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Trocar e ejetar a mídia do leitor de CD de uma VM.
- Ler e gravar a ordem de boot de uma VM.
- Mover disco de VM e volume de contêiner para outro armazenamento do
  mesmo nó.
- Rodar agora um agendamento de backup.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Trocar o barramento de um disco e religar um disco sem uso.
- Mover disco para um armazenamento de outro nó ou para outra máquina.
- Cloud-init, TPM e passagem de dispositivos.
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

#### US-001 — Trocar a mídia e a ordem de boot (P1)

Como operador, quero tirar a ISO do leitor e escolher por onde a VM inicia,
para terminar a instalação de uma máquina criada pelo SetupVibe.

**Por que P1**: sem isso a VM volta ao instalador a cada início.
**Teste independente**: `guest media 100 --eject --yes` enviar o leitor
vazio e `guest boot 100 --order scsi0,ide2 --yes` enviar a ordem.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Mover um disco de armazenamento (P2)

Como operador, quero levar um disco para outro armazenamento, para liberar
espaço ou pôr dados num disco mais rápido.

**Por que P2**: é manutenção sobre máquinas que já existem.
**Teste independente**: `guest disk move 100 --disk scsi1 --storage ssd
--yes` enviar `move_disk` e esperar a tarefa.
**Requisitos**: FR-003, NFR-001, NFR-002

#### US-003 — Rodar um agendamento agora (P2)

Como operador, quero disparar na hora um backup agendado, para ter a cópia
antes de uma mudança sem montar o backup à mão.

**Por que P2**: o backup avulso da spec 0092 já cobre uma máquina por vez.
**Teste independente**: `backup job run backup-a1b2 --yes` enviar um
`vzdump` por nó com as máquinas do agendamento.
**Requisitos**: FR-004, NFR-001, NFR-002

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as duas tools novas aparecem no MCP e Trocar mídia
aparece no detalhe da VM na web e na aba Proxmox da TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003

