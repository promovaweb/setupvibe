# Conceitos do SetupVibe 2

Esta pasta explica como o SetupVibe 2 instala ferramentas, organiza catálogos, gerencia o shell, grava configurações, expõe o serviço web e o servidor MCP, administra servidores Proxmox, cuida de projetos Ansible, da credencial do Tailscale e das máquinas administradas por SSH.

## Páginas desta pasta

| Página | O que explica |
| --- | --- |
| [mise](mise.md) | Como o SetupVibe usa o mise para instalar e fixar runtimes e CLIs, o isolamento na Omarchy, o `mise.lock` e os itens instalados por ele. |
| [Kits](kits.md) | O que são os 13 kits prontos, a diferença para perfis e categorias, os commands `bundle` e o uso na TUI e na web. |
| [Perfis e inventário](perfis-e-inventario.md) | Como os inventários por edição, as categorias, as políticas de versão e os perfis (`essencial`, `remoto`) funcionam. |
| [Canais e versões](canais-e-versoes.md) | Como `version.json`, os canais `stable` e `beta`, o aviso de atualização e o `upgrade` funcionam. |
| [Métodos de instalação](metodos-de-instalacao.md) | Todos os métodos declarados no schema do inventário (`native`, `mise`, `brew`, `winget`, `installer`, `archive`, `git`, `composer`, `gem`, `stack`, `config`, `preinstalled`, `unsupported`), idempotência, `dry-run` e remoção. |
| [Shell e PATH](shell-e-path.md) | Bloco delimitado em `.zshrc` e `.bashrc`, arquivos `.local`, backups, ordem do `PATH`, Starship, tmux e aliases. |
| [Configuração](configuracao.md) | Estrutura de `~/.setupvibe/`, chaves de `settings.json`, cofre de credenciais e variáveis `SETUPVIBE_*`. |
| [Serviço web e MCP](servico-web-e-mcp.md) | Como funcionam o serviço HTTP, o coletor em SQLite, a autenticação, a interface web, a API e o MCP (stdio e HTTP). |
| [Proxmox](proxmox.md) | Como conectar servidores Proxmox VE pela API ou no próprio nó, criar o token com a permissão mínima, guardar o segredo, baixar e enviar imagens, criar modelos a partir de imagens de nuvem, usar arquivos próprios de cloud-init, criar, alterar e controlar VMs e containers LXC, mudar discos, mídia de CD, ordem de boot, cloud-init e placas de rede, criar bridges, VLANs e bonds num nó, ligar armazenamentos, ver os discos dos nós e criar pools sobre eles, cuidar dos serviços, das atualizações, dos registros e da energia de um nó, ver o histórico de uso e prever quando um armazenamento enche, cuidar de usuários, papéis, tokens e permissões, cuidar do firewall, fazer, agendar e restaurar backups, migrar entre nós e abrir o console de uma máquina ou o shell de um nó. |
| [Docker Swarm](docker-swarm.md) | Manager e worker, maioria e número ímpar de managers, esvaziar um nó antes de desligar, etiquetas, rede overlay, segredo e config, como trocar um segredo em uso, como pôr uma máquina nova no cluster e o histórico local de logs do Docker. |
| [Ansible](ansible.md) | Os termos do Ansible, onde ficam máquinas, variáveis, segredos e chaves, o que vai para o Git, um exemplo do projeto novo à primeira conexão, a cópia e a troca da chave e os problemas comuns. |
| [Credencial do Tailscale](tailscale-credencial.md) | Que credencial criar (cliente OAuth com escopo `all` ou token de API), o que cada permissão libera, onde ela fica guardada, as duas formas de colocar uma máquina na rede e como revogar. |
| [Máquinas](maquinas.md) | A lista de máquinas administradas por SSH: adicionar, importar de cinco origens, confirmar a impressão digital, chaves, estado, Tailscale em várias e o que o módulo não faz. |

Voltar para a [documentação principal](../README.md).
