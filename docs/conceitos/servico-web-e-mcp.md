# Serviço web e MCP

Além do CLI e da TUI, o mesmo executável `setupvibe` roda como serviço HTTP em segundo plano (com interface web, API e MCP por HTTP) e como servidor MCP local por stdio.

## Serviço web e API HTTP

O modo serviço existe nas edições Linux com systemd: `remote`, `linux`, `omarchy` e `server`. As edições `macos`, `windows` e `wsl` não têm o grupo `service`.

- **Subir em primeiro plano:** `setupvibe <edição> service run` (ou a option global `--service`) escuta em `service.host:service.port`, por padrão `0.0.0.0:7373`, e responde `GET /healthz`.
- **Instalar no systemd:** `setupvibe <edição> service install` grava `/etc/systemd/system/setupvibe.service` com `~/.local/bin` e os shims do `mise` no `PATH`, habilita e inicia o serviço.
- **Coleta e histórico:** o coletor grava métricas do sistema a cada minuto (e tamanhos de diretórios de `service.directories` a cada 10 minutos, mais Docker quando autorizado) em `~/.setupvibe/service.db`, mantendo 7 dias de histórico.
- **Autenticação e permissões:** na primeira execução, o terminal exibe um código de setup único para criar o PIN de 6 dígitos na interface web. Senhas usam `argon2id`, sessões usam cookie `HttpOnly` + `SameSite=Strict`, e a API HTTP, o acesso ao socket do Docker e o endpoint MCP por HTTP ficam desligados até você habilitá-los no painel. O serviço não faz TLS: exponha-o por Tailscale (`tailscale panel on` ou `tailscale serve`) ou atrás de um proxy reverso.
- **Paridade TUI e web:** tudo o que a TUI da edição mostra ou executa (inventário, kits, plano, confirmação, progresso, Docker, Tailscale, usuários, logs e doctor) existe na interface web usando o mesmo motor de comandos.

## Logs e serviços do Docker Swarm

Com o acesso ao Docker ligado em `service settings --docker on`, o serviço web, a TUI e a CLI oferecem leitura de logs ao vivo e ações de serviços do Swarm:

- **Logs ao vivo:** `GET /api/v1/docker/logs` devolve as últimas linhas (`tail` até 5000, `since`, `timestamps`) e `GET /api/v1/docker/logs/stream` transmite novas linhas por SSE (eventos `line` e `end`), com tarefa e nó em serviços do Swarm. Na web, a tela `/docker/logs/:kind/:ref` abre a partir da ação **Logs** em contêineres e serviços; na TUI, a tecla `l` abre o painel de logs (`p` pausa, `/` filtra, `Esc` volta).
- **Ações de serviços do Swarm:** `docker service scale <ref> <réplicas>`, `docker service restart <ref>` e `docker service remove <ref>` funcionam pela CLI, pela TUI (`s`, `r` e `x` na aba Serviços) e pela web (**Escalar**, **Reiniciar** e **Remover** via `POST /api/v1/operations`), sempre com plano e confirmação. Serviços globais não escalam e serviços que pertencem a uma stack não são removidos sozinhos.
- **17 tools de Docker no MCP:** por stdio e por HTTP (quando o acesso ao Docker está ligado), o MCP expõe as 6 leituras, `docker_logs` (até 1000 linhas, sem fluxo) e as 10 ações de contêiner, serviço, imagem, volume e rede, todas com `dry_run: true` por padrão e `confirm: true` para executar. Por HTTP, nenhuma tool de Docker aparece com o acesso desligado.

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
