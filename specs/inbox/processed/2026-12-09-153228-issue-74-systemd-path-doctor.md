# Inbox: Issue #74: unidade systemd sem ~/.local/bin no PATH e aviso do Doctor no serviço

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T20:32:28Z |
| Slug | issue-74-systemd-path-doctor |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `4a10f51558167669f88f3386151d44b7583685ac183b3f417ee6a5d0af317134` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0064: specs/completed/0064-service-path-selection-sync/spec.md |
| Processada em | 2026-12-09T21:17:16Z |

## Texto original

https://github.com/promovaweb/setupvibe/issues/74 (autor: sandrolborges) — setupvibe.service não define Environment=PATH com ~/.local/bin e shims do mise, e o Doctor do painel manda reabrir o shell em vez de orientar a atualizar a unidade do serviço.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Incluir PATH deduplicado com ~/.local/bin e shims do mise na unidade systemd e ajustar aviso do Doctor quando roda no serviço.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Não identificado no texto original.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Não identificado no texto original.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Não identificado no texto original.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Não identificado no texto original.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Não identificado no texto original.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Não identificado no texto original.

## Pontos a revisar no futuro

**A revisar:** Revisar as lacunas antes da promoção.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
