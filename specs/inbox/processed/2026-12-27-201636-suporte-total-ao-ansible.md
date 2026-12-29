# Suporte total ao Ansible na CLI, no MCP e na API

| Campo | Valor |
| --- | --- |
| Status | Processada |
| Origem | Pedido do Luiz no Claude Code |
| Capturada em | 2026-12-27 20:16 |
| Spec derivada | SPEC-0109: specs/completed/0109-ansible-projetos-segredos/spec.md, SPEC-0110: specs/completed/0110-ansible-execucao/spec.md, SPEC-0113: specs/completed/0113-ansible-ferramentas/spec.md |
| Processada em | 2026-12-29T06:22:41Z |

## Texto original

> o qe temos de ansible hjj? tem que ter suporte total do ansible no cli, mcp e api

## Pré-processamento

- Hoje o SetupVibe 2 só instala o Ansible: item `ansible` do inventário (via
  mise, `pipx:ansible`), presente no kit DevOps, com guia, página de manual e
  dez aliases de shell (`anp`, `ani`, `anping`, `anv`, `ancheck` e outros).
- Não há command, rota de API, tool de MCP, tela web nem tela da TUI que
  opere o Ansible.
- O Stacksfy tem uma camada própria (`stacksfy vps init/setup/configure/
  deploy/validate` e quatro skills), voltada a provisionar Docker Swarm. É
  outro produto; serve de referência.
- O pedido cita CLI, MCP e API. A regra de paridade do projeto (06/12 e
  22/12/2026) acrescenta a web e a TUI na mesma spec.
- Capacidades a cobrir: projetos e `ansible.cfg`, inventários (hosts, grupos
  e variáveis), ping e fatos, comandos avulsos, playbooks (listar, conferir
  sintaxe, simular com diferença, executar com progresso por host), roles e
  collections do Galaxy, Vault, lint e histórico de execuções.
- Pontos sensíveis: senha do Vault, de SSH e de sudo nunca por argumento,
  corpo de operação ou contexto de agente (PR-004); execução real com plano e
  confirmação; no MCP, simulação por padrão.
