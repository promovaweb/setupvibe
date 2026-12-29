# Inbox: Tailscale com uma credencial só

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-29T10:47:39Z |
| Slug | tailscale-credencial-unica |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Brief TA0 do orquestrador, 29/12/2026 |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `12f91d7aa30224f8957756eec1c1b6af3efc3e517190549704326ab0daf4eac3` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0117: specs/completed/0117-tailscale-credencial-unica/spec.md |
| Processada em | 2026-12-29T11:19:04Z |

## Texto original

Consigo fazer que configurar o Tailscale apenas oferecendo o token global, aquele token com todas as opções disponíveis, todas as permissões? Eu consigo oferecer essa configuração única para facilitar para o usuário?

Depois de ler a proposta (OAuth como caminho principal, token de API como alternativa), respondeu: "pode fazer".

## Contexto consultado

estado/briefs/setupvibe-2026-12-29-ta0-opus-spec-tailscale-credencial.md

## Resumo processado

**Inferência:** Configurar o Tailscale do SetupVibe com uma credencial só (cliente OAuth recomendado, token de API como alternativa).

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Hoje o SetupVibe só entra na tailnet pelo login por URL ou QR; não há como preparar a rede, gerar chaves de entrada nem ver as máquinas da rede sem o painel do Tailscale.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Quem instala o SetupVibe em servidores e notebooks e usa a Tailscale para acessar as máquinas.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Uma configuração única: colar a credencial uma vez e o SetupVibe cuida da etiqueta, das chaves de entrada e da lista de máquinas.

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
