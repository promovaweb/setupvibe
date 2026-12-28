# Edição Server

A edição `server` prepara e mantém servidores de aplicações e nós de cluster Docker Swarm em Ubuntu ou Debian, com execução permitida como root, criação de conta de trabalho, endurecimento de segurança reversível, Tailscale e serviço web.

## Para quem é e sistemas aceitos

- Quem provisiona servidores Linux (por exemplo, uma VPS na StayCloud) para rodar aplicações em produção ou montar clusters Docker Swarm.
- Sistemas aceitos: Ubuntu 24.04 ou mais recente e Debian 12 ou mais recente, em arquiteturas x64 ou arm64.

## O que ela instala e administra

O catálogo enxuto da Server reúne 45 itens organizados em 8 kits:

- **Base, shell e monitoramento:** [mise](../../itens/system/mise.md), [Git](../../itens/system/git.md), [Zsh](../../itens/shell/zsh.md), [tmux](../../itens/shell/tmux.md), [ctop](../../itens/devops/ctop.md), [LazyDocker](../../itens/devops/lazydocker.md) e [kit Base](../../kits/base.md).
- **Containers, segurança e rede:** [Docker](../../itens/devops/docker.md), [Portainer](../../itens/devops/portainer.md), [PM2](../../itens/devops/pm2.md), [UFW](../../itens/security/ufw.md), [Fail2ban](../../itens/security/fail2ban.md), [Unattended Upgrades](../../itens/security/unattended-upgrades.md), [Time Sync](../../itens/security/time-sync.md), [Tailscale](../../itens/network/tailscale.md) e os kits [DevOps](../../kits/devops.md), [Segurança](../../kits/security.md) e [Rede](../../kits/network.md).
- **Runtimes e automação:** [Node.js](../../itens/languages/node.md), [Python](../../itens/languages/python.md), [Claude Code](../../itens/ai/claude-code.md), [Codex](../../itens/ai/codex.md) e os kits [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [IA](../../kits/ai.md) e [Documentos](../../kits/documents.md).
- **Operação de servidor:** criação de conta de trabalho (`--user`, `user`), módulo de segurança (`security`), cluster Docker Swarm (`swarm`), servidores [Proxmox VE](../../conceitos/proxmox.md) (`proxmox`), projetos [Ansible](../../conceitos/ansible.md) (`ansible`), serviço HTTP com painel web e MCP (`service`, `mcp`).

## O que ela recusa

- Sistemas fora de Ubuntu 24.04+ ou Debian 12+ (exit code 11, `UNSUPPORTED_SYSTEM`). Para estações Linux com tela, use a [edição Linux](../linux/README.md); para desenvolvimento por SSH, a [edição Remote](../remote/README.md).
- Aplicar o módulo de segurança em uma máquina com sessão gráfica sem confirmação explícita (`--confirm-security`).
- A edição Server é a única em que todos os commands aceitam execução como `root`.

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado rodando como root, módulo de segurança e Docker Swarm. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição, variáveis `SETUPVIBE_*` (incluindo `SETUPVIBE_SWARM_*`), serviço web e MCP. |
| [Uso diário](uso-diario.md) | Atualização, verificação, remoção, backup, migração do SetupVibe 1 e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe server --skill`) ficam em [server/docs/README.md](../../../server/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
