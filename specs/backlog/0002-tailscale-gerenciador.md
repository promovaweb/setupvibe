# Backlog: Tailscale como gerenciador de serviços, proxies e configurações

| Metainformação | Valor |
| --- | --- |
| ID | BACKLOG-0002 |
| Status | Promoted |
| Produto | A esclarecer |
| Épico | A esclarecer |
| Funcionalidade | A esclarecer |
| Tipo | A esclarecer |
| Prioridade | Não priorizado |
| Milestones | |
| Criado em | 2026-12-08 |
| Spec promovida | SPEC-0049 |

## Ideia original

o tailscale ser um gerenciador de serviços, proxies configurações etc (captura specs/inbox/processed/2026-12-08-033014-tailscale-como-gerenciador-de-servicos-proxies-e-configuracoes.md)

## Problema percebido

O módulo Tailscale da TUI e da web só lê o estado; publicar um serviço, abrir o Funnel, mudar uma preferência do nó ou entrar e sair da tailnet exige o terminal e o comando tailscale com sudo.

## Pessoa afetada ou beneficiada

Quem administra a máquina pelo SetupVibe (TUI, web, CLI ou agente pelo MCP) nas edições Remote, Server, Linux e Omarchy.

## Resultado ou valor esperado

Serve, Funnel, configurações do nó e sessão geridos pelos commands do SetupVibe, com plano, confirmação, progresso e resultado na TUI e na web, e as mesmas ações na API e no MCP.

## Contexto

Escopo confirmado pelo Luiz em 08/12/2026: os quatro blocos Serviços (Serve), Proxy público (Funnel), Configurações do nó e Sessão. Código atual: shared/commands/remote-tailscale.ts (status, netcheck, login, serve list/add/remove, só na edição Remote), shared/tailscale/status.ts, shared/tui/tailscale.ts, web/src/modules/tailscale/.

## Referências relacionadas

- Nenhuma referência relevante encontrada.

## Comportamento esperado

A esclarecer.

## Regras de negócio

- A esclarecer conforme risco e complexidade.

## Critérios de aceitação

- A esclarecer antes de considerar o item refinado.

## Qualidades e operação

- Segurança: a avaliar.
- Privacidade: a avaliar.
- Desempenho e volume: a avaliar.
- Auditoria e observabilidade: a avaliar.

## Dependências

- Nenhuma registrada.

## Situações de erro

- A esclarecer.

## Escopo

- Dentro: a esclarecer.
- Fora: a esclarecer.

## Dúvidas, decisões e riscos

- Nenhum registrado.

## Pronto para desenvolvimento

- [ ] O problema e a pessoa beneficiada estão claros.
- [ ] O evento inicial e o resultado esperado estão claros.
- [ ] Permissões, regras e exceções relevantes estão claras.
- [ ] O resultado pode ser verificado objetivamente.
- [ ] Segurança, privacidade e desempenho foram avaliados conforme o risco.
- [ ] Fora de escopo, dependências e decisões pendentes estão registrados.

## Próximo passo

Aprofundar nesta etapa até o item ficar pronto para a skill `specsfy-03-specify`.
