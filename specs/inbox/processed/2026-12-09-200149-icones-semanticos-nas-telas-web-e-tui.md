# Inbox: Ícones semânticos nas telas web e TUI

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-10T01:01:49Z |
| Slug | icones-semanticos-nas-telas-web-e-tui |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `e6f6d41dd47df2cb16918938a4b18020c9da886ef546baa74c41355577411cb0` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0071: specs/completed/0071-semantic-screen-icons/spec.md |
| Processada em | 2026-12-10T01:07:57Z |

## Texto original

usar mais ícones nas telas, tem telas com poucos ícones, representar muito bem os ícones.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Ampliar e padronizar o uso de ícones semânticos nas telas da interface web e da TUI do SetupVibe 2.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Várias telas da web e da TUI têm poucos ícones em títulos, cabeçalhos, métricas, abas, ações e listas, reduzindo a escaneabilidade visual.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Administradores e desenvolvedores que operam o SetupVibe 2 na web e na TUI.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Reconhecimento rápido de conceitos com o mesmo ícone para o mesmo significado em toda a web e na TUI (com reserva em texto/ASCII na TUI).

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Centralizar mapa conceito -> ícone na web (lucide-react, sem nova dependência) e na TUI (shared/tui/icons.ts com fallback plain/ASCII); acessibilidade aria-hidden/aria-label; Inventário e Painel ficam para segunda passada.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Conflito com arquivos em uso por outros agentes (inventory, dashboard, bundles, i18n, guides).

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Spec 0071 cobrindo o mapa semântico unificado e a aplicação de ícones nas telas web e TUI em escopo, com revisão visual antes e depois.

## Pontos a revisar no futuro

**A revisar:** Segunda passada aplicará o mesmo mapa semântico ao Painel (Dashboard) e ao Inventário.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
