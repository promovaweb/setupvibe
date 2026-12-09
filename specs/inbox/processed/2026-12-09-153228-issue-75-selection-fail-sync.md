# Inbox: Issue #75: estado fail persiste no selection.json quando item volta a passar no check

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T20:32:28Z |
| Slug | issue-75-selection-fail-sync |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `a2a4a02727ad6b347011c5c44ba747a557f2e69856cacd1eb70c1e63d9aabe48` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0064: specs/completed/0064-service-path-selection-sync/spec.md |
| Processada em | 2026-12-09T21:17:16Z |

## Texto original

https://github.com/promovaweb/setupvibe/issues/75 (autor: sandrolborges) — Quando um item em selection.json está com status fail e depois passa no check, setupvibe check, setupvibe install (pulo) e setupvibe doctor não regravam status para ok, mantendo aviso falso e sugerindo --force.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Sincronizar status no selection.json quando check, install ou doctor confirmam que o item passa.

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
