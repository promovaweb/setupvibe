# Inbox: Suporte completo ao Proxmox, QEMU, Docker Swarm e WSL

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-23T17:01:15Z |
| Slug | proxmox-virtualizacao-completa |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Pedido feito durante a spec 0089. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `4b55731c134d5e3dfb0797cfd7cc730ef9dcf550f074f8aa5ceca67bdc4f940a` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0090: specs/in-progress/0090-proxmox-base/spec.md |
| Processada em | 2026-12-26T00:13:49Z |

## Texto original

temos que adicionar o suport total para manipulação do proxmox tanto por api quando local, suporte ao qmeu, docker swarm, wsl, tudo que for possivel fazer

## Contexto consultado

- `shared/virtualization/`: já existem os provedores WSL (edição windows) e
  QEMU com QMP (edição omarchy), com `commands/virtualization.ts`, TUI
  (`tui/virtual*.ts`), API e MCP.
- Nenhum código de Proxmox no SetupVibe 2 (nem `qm`, `pvesh` ou a API
  REST do Proxmox VE).
- Docker Swarm: specs 0087 e 0088 entregues e 0089 em andamento; nós,
  redes, volumes, segredos e configs avulsos ficaram planejados para depois
  do histórico de logs.

## Resumo processado

**Inferência:** Gestão do Proxmox VE pelas duas vias, a API REST remota
(token de API, várias máquinas) e a local no próprio nó (`qm`, `pct`,
`pvesh`): nós, VMs e contêineres LXC (criar, iniciar, parar, reiniciar,
console, snapshots, backups, clonagem, templates, migração), armazenamento,
redes e cluster; e ampliar o QEMU, o WSL e o Swarm até cobrir tudo o que
cada um permite, com paridade TUI, web, CLI e MCP.

## Análise inicial

- Escopo grande: deve virar um programa com várias specs, uma por área.
- Dúvidas para o backlog: em quais edições o Proxmox entra (server, linux,
  remote); credencial da API (token cifrado no cofre); prioridade em relação
  às specs do Swarm já na fila.

## Decisão de ordem

- Luiz, 23/12/2026: "Proxmox logo após a 0089". O programa do Proxmox vem
  logo depois da spec 0089. O histórico de logs, os recursos avulsos do
  Swarm e o ReviOS vão para depois dele.
