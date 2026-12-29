# Serviço web e MCP

Além do CLI e da TUI, o mesmo executável `setupvibe` roda como serviço HTTP em segundo plano (com interface web, API e MCP por HTTP) e como servidor MCP local por stdio.

## Serviço web e API HTTP

O modo serviço existe nas edições Linux com systemd: `remote`, `linux`, `omarchy` e `server`. As edições `macos`, `windows` e `wsl` não têm o grupo `service`.

- **Subir em primeiro plano:** `setupvibe <edição> service run` (ou a option global `--service`) escuta em `service.host:service.port`, por padrão `0.0.0.0:7373`, e responde `GET /healthz`.
- **Instalar no systemd:** `setupvibe <edição> service install` grava `/etc/systemd/system/setupvibe.service` com `~/.local/bin` e os shims do `mise` no `PATH`, habilita e inicia o serviço.
- **Coleta e histórico:** o coletor grava métricas do sistema a cada minuto (e tamanhos de diretórios de `service.directories` a cada 10 minutos, mais Docker quando autorizado) em `~/.setupvibe/service.db`, mantendo 7 dias de histórico.
- **Autenticação e permissões:** na primeira execução, o terminal exibe um código de setup único para criar o PIN de 6 dígitos na interface web. Senhas usam `argon2id`, sessões usam cookie `HttpOnly` + `SameSite=Strict`, e a API HTTP, o acesso ao socket do Docker e o endpoint MCP por HTTP ficam desligados até você habilitá-los no painel. O serviço não faz TLS: exponha-o por Tailscale (`tailscale panel on` ou `tailscale serve`) ou atrás de um proxy reverso.
- **Paridade TUI e web:** tudo o que a TUI da edição mostra ou executa (inventário, kits, plano, confirmação, progresso, Docker, [Proxmox](proxmox.md), Tailscale, usuários, logs e doctor) existe na interface web usando o mesmo motor de comandos.
- **Credencial do Tailscale e Máquinas:** a web tem as visões Credencial e Rede do Tailscale e o módulo Máquinas (`/machines`, incluindo Lista, Chaves e Histórico em `/machines/runs`), com as rotas `GET /api/v1/tailscale/credential`, `GET /api/v1/tailscale/network`, `GET /api/v1/machines`, `GET /api/v1/machines/runs` e `GET /api/v1/machines/:name/runs`, e as mudanças por `POST /api/v1/operations` (`update`, `reboot`, `remote-init` e `ansible-inventory`). A credencial entra só por `POST /api/v1/tailscale/credential`, com a sessão aberta, nunca com a chave da API. A API recusa `machines ssh`, `machines run` e `sudo_secret` nas operações de `machines`. Nenhuma rota recebe senha. Veja [Credencial do Tailscale](tailscale-credencial.md) e [Máquinas](maquinas.md).

## Logs e serviços do Docker Swarm

Com o acesso ao Docker ligado em `service settings --docker on`, o serviço web, a TUI e a CLI oferecem leitura de logs ao vivo e ações de serviços do Swarm:

- **Logs ao vivo:** `GET /api/v1/docker/logs` devolve as últimas linhas (`tail` até 5000, `since`, `timestamps`) e `GET /api/v1/docker/logs/stream` transmite novas linhas por SSE (eventos `line` e `end`), com tarefa e nó em serviços do Swarm. Na web, a tela `/docker/logs/:kind/:ref` abre a partir da ação **Logs** em containers e serviços; na TUI, a tecla `l` abre o painel de logs (`p` pausa, `/` filtra, `Esc` volta).
- **Ações de serviços do Swarm:** `docker service scale <ref> <réplicas>`, `docker service restart <ref>` e `docker service remove <ref>` funcionam pela CLI, pela TUI (`s`, `r` e `x` na aba Serviços) e pela web (**Escalar**, **Reiniciar** e **Remover** via `POST /api/v1/operations`), sempre com plano e confirmação. Serviços globais não escalam e serviços que pertencem a uma stack não são removidos sozinhos.
- **Stacks do Docker Swarm:** `docker stacks` e `docker stack show|candidates|adopt|release|graph|save|deploy|remove` gerem stacks pelo arquivo fonte registrado na tabela `managed_stacks` do `service.db` (sem reconstrução de YAML a partir dos serviços). `docker stack candidates` varre `docker.stackSearchPaths` e ordena os candidatos pela semelhança com os serviços em execução; `docker stack adopt` vincula o arquivo fonte e `docker stack release` remove o vínculo sem tocar no arquivo nem no Swarm. A edição grava no próprio arquivo fonte com trava `--base-sha256`, validação por `docker stack config` na pasta do arquivo (resolvendo caminhos relativos, até 512 KiB, CLI `docker` 25+) e até 10 versões anteriores em `~/.setupvibe/stacks/<nome>/versions/` (`0700`/`0600`). Stacks sem arquivo fonte ficam em modo somente leitura, e remover uma stack adotada nunca apaga o arquivo fonte. Na API HTTP, `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/candidates`, `GET /api/v1/docker/stacks/:name`, `GET /api/v1/docker/stacks/:name/graph`, `GET /api/v1/docker/stacks/:name/source` e `PUT /api/v1/docker/stacks/:name/file` (com `baseSha256` e conflito `409`) atendem leitura, mapa e gravação; adoção (`adopt stack`), liberação (`release stack`), deploy e remoção passam por `POST /api/v1/operations`. Na web, a coleção **Stacks** abre **Selecionar stacks do servidor** (`/docker/stacks/fontes`), detalhe com abas **Serviços**, **Mapa** e **Arquivo fonte** (`/docker/stacks/:name`), **Mapa da stack** (`/docker/stacks/:name/mapa`), `/docker/stacks/new` e `/docker/stacks/:name/edit`; na TUI, `f`, `Enter`, `m`, `l`, `n`, `e`, `d` e `x` operam a coleção.
- **Swarm: nós, entrada de máquinas, segredos e configs:** `docker nodes`, `docker node show|availability|promote|demote|label|remove`, `docker swarm join|rotate`, `docker secrets`, `docker secret show|create|remove`, `docker configs`, `docker config show|create|remove`, `docker network show|create` e `docker volume show|create` funcionam pela CLI, pela TUI (coleções Nós, Segredos e Configs) e pela web (`/docker/nodes`, `/docker/swarm/join`, `/docker/secrets` e `/docker/configs`). O token de entrada só aparece no terminal, com `docker swarm join <papel> --reveal`, e o valor de um segredo nunca volta. Criar segredos e configs pela API usa `POST /api/v1/docker/secrets` e `POST /api/v1/docker/configs`, só com sessão; as outras mudanças passam por `POST /api/v1/operations`. Os termos e os cuidados estão em [Docker Swarm](docker-swarm.md).
- **Histórico local de logs:** `docker logs history sources|show|enable|disable|read|export|clear` guarda os logs de um container ou de um serviço em `~/.setupvibe/docker-logs/`, de 1 a 90 dias por fonte (7 por padrão), com o teto global `service.docker_logs_max_mb` (500 MB). A guarda começa ao ligar, o dia é em UTC, desligar preserva os arquivos e apagar é definitivo. Na API, `GET /api/v1/docker/logs/history` e as rotas da fonte leem, filtram e baixam; na web, `/docker/logs/history`; na TUI, a tecla `H` no módulo Docker.
- **31 tools de Docker no MCP:** por stdio e por HTTP (quando o acesso ao Docker está ligado), o MCP expõe as 6 leituras, `docker_logs` (até 1000 linhas, sem fluxo), as 10 ações de container, serviço, imagem, volume e rede, as 9 tools de stacks, as 2 do Swarm (`docker_swarm` e `docker_swarm_action`) e as 3 do histórico de logs (`docker_log_history_sources`, `docker_log_history_read` e `docker_log_history_enable`). As tools de stacks são `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy` e `docker_stack_remove`, todas as ações com `dry_run: true` por padrão e `confirm: true` para executar (em `docker_stack_save`, `dry_run: false` grava após validar e conferir `base_sha256`). Por HTTP, nenhuma tool de Docker aparece com o acesso desligado.

```bash
setupvibe remote service run --port 7373
setupvibe remote service install --dry-run
setupvibe remote service status
setupvibe remote service url
```

## Servidor MCP (stdio e HTTP)

O servidor MCP expõe tools, resources e prompts para agentes de IA (Claude Code, Codex, OpenCode e clientes compatíveis) consultarem o sistema, lerem a documentação e executarem operações com plano e verificação.

- **MCP por stdio (todas as edições):** rode `setupvibe mcp` (usando a edição salva) ou `setupvibe <edição> mcp`. Para registrar o servidor automaticamente no Claude Code, Codex ou OpenCode, use `setupvibe <edição> mcp install --dry-run` e depois sem `--dry-run`.
- **MCP por HTTP (edições com serviço):** quando a API e a chave de API estão ativadas no serviço, o mesmo servidor HTTP expõe o endpoint MCP pela rede, útil para um agente controlar uma VPS ou servidor remoto. Também é possível usar stdio via SSH sem TTY (`ssh -T dev@vps /usr/local/bin/setupvibe remote mcp`).
- **Tailscale e Máquinas no MCP:** na Remote, na Server, na Linux e na Omarchy, `tailscale_network` lê a rede sem a credencial, `tailscale_network_action` só aprova uma máquina, `machines` lê a lista e o histórico (`view: runs`) sem abrir SSH e `machines_action` lê o estado agora, instala o Tailscale ou atualiza pacotes (`update`) com plano por padrão. Terminal, comando livre, reiniciar, `remote init` e inventário ficam fora, e nenhuma tool recebe senha ou chave.

```json
{
  "mcpServers": {
    "setupvibe": {
      "command": "/usr/local/bin/setupvibe",
      "args": ["remote", "mcp"]
    }
  }
}
```

## Onde continuar

- Leia o passo a passo completo do serviço em [Serviço, interface web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md).
- Consulte todas as tools, resources e prompts na referência `mcp.md` da sua edição, por exemplo [remote/docs/mcp.md](../../remote/docs/mcp.md) ou [linux/docs/mcp.md](../../linux/docs/mcp.md).
- Veja os commands dos grupos `service` e `mcp` no [índice de commands](../comandos/README.md#service).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
