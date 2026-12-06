# 0013 Módulos Tailscale e Máquina na TUI e no MCP

Status: done

## Goal

Quem trabalha em várias máquinas pela tailnet quer ver, sem sair do SetupVibe, se o Tailscale está de pé e como a máquina está de CPU, memória e disco.

## Behavior

O módulo Tailscale mostra esta máquina (estado, nome, DNS, IPs, tailnet, MagicDNS, versão, expiração da chave, exit node, tags e rotas), os serviços publicados com serve e Funnel, os avisos de saúde, as máquinas da tailnet com conexão direta ou por relay e o detalhe da escolhida; `n` roda a checagem de rede. Tudo é lido do cliente local.

O módulo Máquina mostra, a cada segundo, CPU total com histórico de 60 segundos, carga, temperatura quando há sensor, uma barra por núcleo, RAM e swap com histórico, rede por interface, leituras e escritas de disco e os processos que mais usam CPU. Na Home, o cartão Machine se atualiza a cada 2 segundos e o Tailscale a cada 15.

## Design

`shared/tailscale/status.ts` lê `tailscale status`, serve, netcheck e o mapa de relays. `shared/system/info.ts` lê `/proc` e `ps` por um amostrador que guarda os contadores anteriores. As telas ficam em `shared/tui/tailscale.ts` e `shared/tui/machine.ts`. As tools reutilizam as mesmas funções.

## Surface

- Adiciona as screens `tailscale` (`j` `k`, `n`, `u`) e `machine` (`u`).
- Adiciona as tools `tailscale` e `machine`, com efeito `read`.

## Tasks

- [x] Screen `tailscale` com máquina, serve, saúde, netcheck e peers `#termfy-tui`
- [x] Screen `machine` com leituras ao vivo e histórico `#termfy-tui`
- [x] Cartões da Home com atualização própria `#termfy-tui`
- [x] Tools `tailscale` e `machine` `#termfy-mcp`

## Tests

- [x] `bun test shared/tests/tailscale-machine.test.ts`: os dois módulos, os parsers e o bento da Home
- [x] Quadros da TUI conferidos numa máquina com Tailscale real: 16 máquinas, 8 serviços publicados e netcheck (dev.20)

## Notes

- 2026-11-13: entregue em v2.0.0-dev.20, dev.22 e dev.25.
- 2026-12-05: ClickUp: [18 · Aba Tailscale na TUI](https://app.clickup.com/t/17tr6jh9kk9).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
