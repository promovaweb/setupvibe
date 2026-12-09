# Inbox: Issue #73: fontes APT duplicadas (Docker e Tailscale) com Signed-By em conflito

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T20:32:28Z |
| Slug | issue-73-apt-signed-by-conflict |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `17b102672115a693087d4dca684bc78c58ddc7b0a924ffd7a09af2c30bb56fe7` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0063: specs/completed/0063-apt-sources-conflict/spec.md |
| Processada em | 2026-12-09T21:17:16Z |

## Texto original

https://github.com/promovaweb/setupvibe/issues/73 (autor: sandrolborges) — Quando Docker ou Tailscale já têm fonte APT (.sources ou .list), o SetupVibe grava setupvibe-docker.list / setupvibe-tailscale.list com outro Signed-By, travando todo apt-get. Reaproveitar fonte ativa existente e detectar/reparar conflito no Doctor.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Evitar fontes APT duplicadas em aptRepositorySteps e detectar/corrigir conflitos Signed-By no Doctor.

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
